/**
 * @typedef Options
 * @property {string} functionName Local identifier of the imported tracker function.
 * @property {string} moduleName Module specifier from which the tracker is imported.
 * @property {boolean | undefined} [asyncContext=false] Calls the active tracker with a null flag
 * before awaiting a value or iterating an async iterable.
 */

/**
 * @param {{ types: typeof import('@babel/types') }} api
 * @param {Options} options
 * @returns {import('@babel/core').PluginObj}
 */
export default function plugin({ types: t }, options) {
  /** @typedef {import('@babel/types').Node} Node */
  /** @typedef {import('@babel/types').Statement} Statement */
  /** @typedef {import('@babel/types').Expression} Expression */
  /** @typedef {import('@babel/types').Identifier} Identifier */
  /** @typedef {import('@babel/types').BlockStatement} BlockStatement */
  /** @typedef {import('@babel/types').ExpressionStatement} ExpressionStatement */
  /** @typedef {import('@babel/types').FunctionDeclaration} FunctionDeclaration */
  /** @typedef {import('@babel/types').ReturnStatement} ReturnStatement */
  /** @typedef {import('@babel/core').NodePath<import('@babel/types').Program>} ProgramPath */
  /** @typedef {import('@babel/core').NodePath<BlockStatement>} BlockPath */
  /** @typedef {import('@babel/core').NodePath<ReturnStatement>} ReturnPath */
  /** @typedef {'primitive' | 'settled' | 'pending' | 'mixed'} ReturnKind */
  /** @typedef {{ handler: BlockStatement | undefined, finalizer: BlockStatement | undefined }} TryGuard */
  /** @typedef {'string' | 'number' | 'bigint' | 'boolean' | 'symbol' | 'undefined'} PrimitiveJsType */
  /** @typedef { PrimitiveJsType | 'object' | 'function'} JsType */
  /** @typedef {'inline' | 'functionExit' | 'deferred'} TrackingMode */
  /** @typedef {(name?: string) => Identifier} Uid */
  /** @typedef {BlockBase & { mode: 'inline' }} InlineContext */
  /** @typedef {InlineContext | ExitContext} BlockContext */

  /**
   * @typedef BlockBase
   * @property {BlockAnalysis} analysis
   * @property {Uid} uid
   * @property {Identifier} end
   * @property {Statement[]} prefix
   */

  /**
   * @typedef {BlockBase & {
   *   mode: 'functionExit' | 'deferred',
   *   singleImmediate: boolean,
   *   value: Identifier,
   *   pendingFlag: Identifier | null,
   *   returning: Identifier | null,
   *   exit: Identifier | null,
   *   last: Statement,
   * }} ExitContext
   */

  /**
   * @typedef BlockAnalysis
   * @property {boolean} async
   * @property {boolean} immediate
   * @property {boolean} inline
   * @property {boolean} pending
   * @property {boolean} settled
   * @property {ExpressionStatement[]} starts
   * @property {Identifier[]} ends
   * @property {Set<string>} labels
   * @property {ReturnPath[]} returns
   * @property {TryGuard[]} tries
   */

  /**
   * @typedef {{
   *   ends: Identifier[],
   *   value: Identifier,
   *   failed: Identifier,
   *   errorId: Identifier,
   *   condition: Expression,
   *   cleanup: Statement[]
   * }} SettlementContext
   */

  /**
   * @typedef ExitBody
   * @property {Statement[]} body
   * @property {Identifier} errorId
   * @property {import('@babel/types').VariableDeclarator[]} locals
   */

  /**
   * @typedef ModuleContext
   * @property {ProgramPath['scope']} scope
   * @property {Identifier[]} ends
   * @property {number} active
   * @property {Statement[]} body Statements waiting for a shared error handler.
   * @property {Statement[]} output
   * @property {import('@babel/types').ExportSpecifier[]} exports
   */

  /**
   * @typedef TrackingSites
   * @property {Map<BlockPath, number>} blocks
   * @property {Set<ExpressionStatement>} calls
   * @property {Set<ExpressionStatement>} moduleStarts
   */

  validateOptions(options);

  const { functionName, moduleName, asyncContext = false } = options;

  const { cloneNode: clone, variableDeclarator: declare, expressionStatement } = t;

  const generatedTries = new WeakSet();
  const handledAwaits = new WeakSet();
  const generatedReturnAssignments = new WeakSet();
  const settledResults = new WeakSet();

  /** @type {WeakMap<Expression, ReturnKind>} */
  const branchKinds = new WeakMap();

  /** @param {Options | undefined} opts */
  function validateOptions(opts) {
    /** @type {Record<keyof Options, JsType[]>}  */
    const optionTypes = {
      functionName: ['string'],
      moduleName: ['string'],
      asyncContext: ['boolean', 'undefined'],
    };

    const optionKeys = /** @type {(keyof Options)[]} */ (Object.keys(optionTypes));

    for (const key of optionKeys) {
      const type = typeof (opts || {})[key];
      const types = optionTypes[key];

      if (!types.includes(type)) {
        throw new Error(
          `babel-plugin-function-tracker option "${key}" must be a ${types.join(' or ')}.`,
        );
      }
    }
  }

  /** @param {{ value: Identifier }} p */
  function clearPendingValue({ value }) {
    return expressionStatement(t.assignmentExpression('=', value, undef()));
  }

  /** @param {{ err: Identifier, end: Identifier }} p */
  function throwEnd({ err, end }) {
    return t.catchClause(
      err,
      t.blockStatement([
        t.throwStatement(t.callExpression(end, [clone(err), t.booleanLiteral(true)])),
      ]),
    );
  }

  /** @param {{ body: Statement[], err: Identifier, end: Identifier }} p */
  function buildDirectTry({ body, err, end }) {
    return t.tryStatement(t.blockStatement(body), throwEnd({ err, end }));
  }

  /** @param {{ failed: Identifier, value: Identifier, err: Identifier }} p */
  function catchError({ failed, value, err }) {
    return t.catchClause(
      err,
      t.blockStatement([
        expressionStatement(t.assignmentExpression('=', failed, t.booleanLiteral(true))),
        expressionStatement(t.assignmentExpression('=', value, clone(err))),
        t.throwStatement(clone(err)),
      ]),
    );
  }

  /** @param {{ body: Statement[], failed: Identifier, value: Identifier, err: Identifier, cleanup: Statement[] }} p */
  function buildDeferredTry({ body, failed, value, err, cleanup }) {
    return t.tryStatement(
      t.blockStatement(body),
      catchError({ failed, value, err }),
      t.blockStatement(cleanup),
    );
  }

  /** @param {{ body: Statement }} p */
  function nestedReturn({ body }) {
    const fn = t.arrowFunctionExpression([], t.blockStatement([body]), true);

    return t.returnStatement(t.callExpression(fn, []));
  }

  /** @param {{ saved: Identifier, value: Identifier, body: Statement[] }} p */
  function savePending({ saved, value, body }) {
    return [
      t.variableDeclaration('const', [declare(saved, clone(value))]),
      expressionStatement(t.assignmentExpression('=', clone(value), undef())),
      ...body,
      expressionStatement(t.assignmentExpression('=', clone(value), clone(saved))),
    ];
  }

  /** @param {string} name */
  function typeLiteral(name) {
    const literal = t.stringLiteral(name);
    literal.extra = { rawValue: name, raw: JSON.stringify(name) };

    return literal;
  }

  /** @param {{ value: Identifier }} p */
  function canAwait({ value }) {
    const typeofVal = t.unaryExpression('typeof', clone(value));

    return t.logicalExpression(
      '&&',
      t.binaryExpression('!==', value, t.nullLiteral()),
      t.logicalExpression(
        '||',
        t.binaryExpression('===', typeofVal, typeLiteral('object')),
        t.binaryExpression('===', clone(typeofVal), typeLiteral('function')),
      ),
    );
  }

  /** @param {{ end: Identifier, value: Expression, err: Identifier }} p */
  function awaitResult({ end, value, err }) {
    const result = t.callExpression(clone(end), [
      t.awaitExpression(value),
      t.booleanLiteral(false),
    ]);

    return t.tryStatement(t.blockStatement([t.returnStatement(result)]), throwEnd({ err, end }));
  }

  /** @param {{ value: Identifier, pending: Expression, failed: Identifier, err: Identifier, cleanup: Statement[] }} p */
  function awaitMany({ value, pending, failed, err, cleanup }) {
    const assign = t.assignmentExpression('=', clone(value), t.awaitExpression(pending));

    return t.tryStatement(
      t.blockStatement([t.returnStatement(assign)]),
      catchError({ failed, value, err }),
      t.blockStatement(cleanup),
    );
  }

  function undef() {
    return t.unaryExpression('void', t.numericLiteral(0));
  }

  /** @param {Node} arg */
  function isPrimitiveLiteral(arg) {
    return t.isLiteral(arg) && !t.isTemplateLiteral(arg) && !t.isRegExpLiteral(arg);
  }

  /**
   * @param {Expression} arg
   * @returns {Expression}
   */
  function returnedValue(arg) {
    switch (arg.type) {
      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSTypeAssertion':
      case 'TSNonNullExpression':
      case 'TSSatisfiesExpression':
      case 'TypeCastExpression':
        return returnedValue(arg.expression);
      case 'SequenceExpression':
        return returnedValue(arg.expressions[arg.expressions.length - 1]);
      case 'AssignmentExpression':
        return generatedReturnAssignments.has(arg) ? returnedValue(arg.right) : arg;
      default:
        return arg;
    }
  }

  /**
   * @param {Expression | null | undefined} arg
   * @returns {ReturnKind}
   */
  function returnKind(arg) {
    if (!arg) {
      return 'primitive';
    }

    const expr = returnedValue(arg);

    if (t.isAwaitExpression(expr) || settledResults.has(expr)) {
      return 'settled';
    }

    if (isPrimitiveLiteral(expr)) {
      return 'primitive';
    }

    if (!t.isConditionalExpression(expr) && !t.isLogicalExpression(expr)) {
      return 'pending';
    }

    const cached = branchKinds.get(expr);

    if (cached) {
      return cached;
    }

    const left = returnKind(t.isConditionalExpression(expr) ? expr.consequent : expr.left);
    const right = returnKind(t.isConditionalExpression(expr) ? expr.alternate : expr.right);
    let kind = left;

    if (left !== right) {
      const bothReady =
        (left === 'settled' || left === 'primitive') &&
        (right === 'settled' || right === 'primitive');

      kind = bothReady ? 'settled' : 'mixed';
    }

    branchKinds.set(expr, kind);

    return kind;
  }

  /**
   * @param {Expression} arg
   * @param {Identifier} flag
   * @returns {Expression}
   */
  function markPending(arg, flag) {
    const kind = returnKind(arg);

    if (kind !== 'mixed') {
      return t.sequenceExpression([
        t.assignmentExpression('=', clone(flag), t.booleanLiteral(kind === 'pending')),
        arg,
      ]);
    }

    const expr = returnedValue(arg);

    if (t.isConditionalExpression(expr)) {
      expr.consequent = markPending(expr.consequent, flag);
      expr.alternate = markPending(expr.alternate, flag);
    } else if (t.isLogicalExpression(expr)) {
      expr.left = markPending(expr.left, flag);
      expr.right = markPending(expr.right, flag);
    }

    return arg;
  }

  /** @param {import('@babel/core').NodePath} path */
  function skipFunction(path) {
    if (path.isMethod()) {
      path.skipKey('body');
      path.skipKey('params');
    } else {
      path.skip();
    }
  }

  /**
   * @param {Statement | null | undefined} stmt
   * @returns {boolean}
   */
  function alwaysExits(stmt) {
    if (t.isBlockStatement(stmt)) {
      return alwaysExits(stmt.body[stmt.body.length - 1]);
    }

    if (t.isIfStatement(stmt)) {
      return alwaysExits(stmt.consequent) && alwaysExits(stmt.alternate);
    }

    return t.isReturnStatement(stmt) || t.isThrowStatement(stmt);
  }

  /** @param {BlockStatement | null | undefined} body */
  function getGuardedBody(body) {
    return body && !t.isReturnStatement(body.body[0]) ? body : undefined;
  }

  /**
   * @param {BlockAnalysis} analysis
   * @returns {import('@babel/core').Visitor}
   */
  function createAnalysisVisitor(analysis) {
    const { async, returns, labels, tries } = analysis;

    return {
      enter(path) {
        const child = path.node;

        if (t.isFunction(child)) {
          skipFunction(path);

          return;
        }

        if (path.isReturnStatement()) {
          returns.push(path);
        }

        if (t.isLabeledStatement(child)) {
          labels.add(child.label.name);
        }

        if (t.isTryStatement(child)) {
          if (!generatedTries.has(child)) {
            tries.push({
              handler: getGuardedBody(child.handler && child.handler.body),
              finalizer: getGuardedBody(child.finalizer),
            });
          }

          if (async || child.finalizer) {
            analysis.inline = false;
          }
        }

        if (
          t.isBreakStatement(child) ||
          t.isContinueStatement(child) ||
          t.isForOfStatement(child)
        ) {
          analysis.inline = false;
        }

        if (t.isVariableDeclaration(child) && child.kind.endsWith('using')) {
          analysis.inline = false;
        }
      },
    };
  }

  /** @param {BlockAnalysis} analysis */
  function analyzeReturns(analysis) {
    for (const { node } of analysis.returns) {
      const kind = returnKind(node.argument);

      if (kind === 'mixed') {
        analysis.inline = false;
        analysis.pending = true;
        analysis.settled = true;

        return;
      }

      if (kind === 'pending') {
        analysis.pending = true;
      }

      if (kind === 'settled') {
        analysis.settled = true;
      }
    }
  }

  /**
   * @param {import('@babel/core').Visitor} visitor
   * @param {BlockPath | ProgramPath} block
   * @param {ExpressionStatement[]} starts
   * @param {Identifier[]} ends
   */
  function attachAsyncContextVisitors(visitor, block, starts, ends) {
    let activeCount = 0;
    let suspended = false;

    visitor.ExpressionStatement = {
      exit(path) {
        if (path.parentPath === block && path.node === starts[activeCount]) {
          activeCount += 1;
        }
      },
    };

    visitor.VariableDeclaration = (path) => {
      if (activeCount && path.node.kind === 'await using' && path.parentPath !== block) {
        suspended = true;
      }
    };

    visitor.AwaitExpression = {
      exit({ node }) {
        if (!activeCount) {
          return;
        }

        suspended = true;

        if (!asyncContext || handledAwaits.has(node)) {
          return;
        }

        handledAwaits.add(node);
        node.argument = wrapAsyncContext(ends, node.argument, activeCount);
      },
    };

    visitor.ForOfStatement = {
      exit({ node }) {
        if (!node.await || !activeCount) {
          return;
        }

        suspended = true;

        if (!asyncContext || handledAwaits.has(node)) {
          return;
        }

        handledAwaits.add(node);
        node.right = wrapAsyncContext(ends, node.right, activeCount);
      },
    };

    return () => suspended;
  }

  /**
   * @param {BlockPath | ProgramPath} block
   * @param {Set<ExpressionStatement>} calls
   */
  function collectTrackers(block, calls) {
    /**
     * @param {Statement} s
     * @returns {s is ExpressionStatement}
     */
    function isStartCall(s) {
      return t.isExpressionStatement(s) && calls.has(s);
    }

    const starts = block.node.body.filter(isStartCall);

    const ends = starts.map(() => block.scope.generateUidIdentifier('end'));

    return { starts, ends };
  }

  /**
   * @param {BlockPath} block
   * @param {Set<ExpressionStatement>} calls
   */
  function analyze(block, calls) {
    const { node } = block;
    const fn = block.getFunctionParent();

    if (fn && fn.node.generator) {
      throw block.buildCodeFrameError('Function tracking does not support generator functions.');
    }

    const async = Boolean(fn && fn.node.async);
    preserveDeclarations(block);

    const { starts, ends } = collectTrackers(block, calls);
    const first = starts[0].expression;

    const immediate =
      node.body[0] === starts[0] &&
      t.isCallExpression(first) &&
      first.arguments.every(isPrimitiveLiteral);

    /** @type {BlockAnalysis} */
    const analysis = {
      async,
      immediate,
      starts,
      ends,
      inline: immediate && starts.length === 1 && (!async || block.parentPath.isFunction()),
      pending: false,
      settled: false,
      labels: new Set(),
      returns: [],
      tries: [],
    };

    const visitor = createAnalysisVisitor(analysis);

    if ((!fn || async) && asyncContext) {
      attachAsyncContextVisitors(visitor, block, starts, ends);
    }

    block.traverse(visitor);

    if (async) {
      analyzeReturns(analysis);
    }

    return analysis;
  }

  /** @param {BlockPath} block */
  function preserveDeclarations(block) {
    const { node, scope, parentPath } = block;

    if (!parentPath.isFunction()) {
      return;
    }

    const hoisted = /** @type {Map<string, FunctionDeclaration>} */ (new Map());

    const body = node.body.filter((statement) => {
      if (!t.isFunctionDeclaration(statement) || !statement.id) {
        return true;
      }

      const { name } = statement.id;
      const binding = scope.getOwnBinding(name);

      if (!binding) {
        return true;
      }

      const repeated = binding.constantViolations.some(
        (path) => path.isFunctionDeclaration() || path.isVariableDeclarator(),
      );

      if (binding.kind !== 'var' && !repeated) {
        return true;
      }

      hoisted.set(name, statement);

      return false;
    });

    for (const [name, declaration] of hoisted) {
      const expression = t.toExpression(declaration);
      expression.id = null;
      body.unshift(
        t.variableDeclaration('var', [t.variableDeclarator(t.identifier(name), expression)]),
      );
    }

    node.body = body;
  }

  /**
   * @param {Identifier} id
   * @param {Expression} [arg]
   */
  function finish(id, arg = undef()) {
    return t.callExpression(clone(id), [arg, t.booleanLiteral(false)]);
  }

  /** @param {BlockContext} ctx */
  function rewriteReturns(ctx) {
    const { async, returns, ends } = ctx.analysis;

    for (const path of returns) {
      const result = path.node;
      let arg = result.argument || undef();

      if (ctx.mode === 'inline') {
        if (async && returnKind(result.argument) === 'pending') {
          arg = t.awaitExpression(asyncContext ? wrapAsyncContext(ends, arg) : arg);
        }

        result.argument = finish(ctx.end, arg);
        continue;
      }

      const { value, pendingFlag, last, exit } = ctx;

      if (
        t.isArrowFunctionExpression(arg) ||
        ((t.isFunctionExpression(arg) || t.isClassExpression(arg)) && !arg.id)
      ) {
        arg = t.sequenceExpression([t.numericLiteral(0), arg]);
      }

      if (pendingFlag) {
        arg = markPending(arg, pendingFlag);
      }

      const save = t.assignmentExpression('=', clone(value), arg);

      if (ctx.mode === 'deferred') {
        if (async) {
          generatedReturnAssignments.add(save);
        }

        result.argument = ctx.returning
          ? t.sequenceExpression([
              t.assignmentExpression('=', clone(ctx.returning), t.booleanLiteral(true)),
              save,
            ])
          : save;
      } else if (result === last) {
        path.replaceWith(expressionStatement(save));
      } else {
        path.replaceWithMultiple([
          expressionStatement(save),
          t.breakStatement(exit && clone(exit)),
        ]);
      }
    }
  }

  /**
   * @param {TryGuard[]} tries
   * @param {Identifier[]} state
   * @param {Uid} uid
   */
  function guardTries(tries, state, uid) {
    for (const { handler, finalizer } of tries) {
      for (const id of state) {
        if (handler) {
          handler.body.unshift(clearPendingValue({ value: clone(id) }));
        }

        if (finalizer) {
          finalizer.body = savePending({ saved: uid('p'), value: clone(id), body: finalizer.body });
        }
      }
    }
  }

  /**
   * @param {ExpressionStatement[]} starts
   * @param {Identifier[]} ends
   * @param {Identifier} value
   * @param {Identifier} failed
   * @param {boolean} immediate
   * @param {import('@babel/types').VariableDeclarator[]} locals
   */
  function buildCleanup(starts, ends, value, failed, immediate, locals) {
    /** @type {Statement[]} */
    const cleanup = [];

    for (let i = ends.length - 1; i >= 0; i -= 1) {
      const id = ends[i];
      const result = t.callExpression(clone(id), [clone(value), clone(failed)]);
      const call = expressionStatement(t.assignmentExpression('=', clone(value), result));

      if (immediate && i === 0) {
        cleanup.push(call);
      } else {
        locals.push(declare(id));
        const start = starts[i];
        start.expression = t.assignmentExpression('=', clone(id), start.expression);
        cleanup.push(t.ifStatement(clone(id), call));
      }
    }

    return cleanup;
  }

  /** @param {SettlementContext} ctx */
  function buildSettlement({ ends, value, failed, errorId, condition, cleanup }) {
    const pendingValue = asyncContext ? wrapAsyncContext(ends, clone(value)) : clone(value);

    const settlement =
      ends.length === 1
        ? awaitResult({
            end: clone(ends[0]),
            value: pendingValue,
            err: clone(errorId),
          })
        : awaitMany({
            value: clone(value),
            failed: clone(failed),
            err: clone(errorId),
            pending: pendingValue,
            cleanup: cleanup.map((s) => clone(s)),
          });

    return t.ifStatement(condition, nestedReturn({ body: settlement }));
  }

  /**
   * @param {BlockAnalysis} analysis
   * @param {boolean} functionBody
   * @param {boolean} singleImmediate
   * @returns {TrackingMode}
   */
  function selectMode(analysis, functionBody, singleImmediate) {
    if (analysis.inline) {
      return 'inline';
    }

    if (functionBody && (singleImmediate || analysis.pending)) {
      return 'functionExit';
    }

    return 'deferred';
  }

  /**
   * @param {BlockAnalysis} analysis
   * @param {Statement} last
   * @param {Uid} uid
   */
  function createExitLabel({ returns, labels }, last, uid) {
    const loop = t.isForOfStatement(last) ? last.body : null;

    const needsLabel = returns.some(
      ({ node: result, parent }) =>
        result !== last && result !== loop && !(t.isBlockStatement(loop) && parent === loop),
    );

    if (!needsLabel) {
      return null;
    }

    let exit = uid('exit');

    while (labels.has(exit.name)) {
      exit = uid('exit');
    }

    return exit;
  }

  /**
   * @param {BlockPath} block
   * @param {BlockAnalysis} analysis
   * @returns {BlockContext}
   */
  function createBlockContext(block, analysis) {
    const { starts, ends, immediate, pending, settled } = analysis;
    const { scope, node } = block;
    const uid = scope.generateUidIdentifier.bind(scope);
    const [end] = ends;
    const singleImmediate = immediate && ends.length === 1;
    const mode = selectMode(analysis, block.parentPath.isFunction(), singleImmediate);

    const prefix = immediate
      ? [t.variableDeclaration('const', [declare(end, starts[0].expression)])]
      : [];

    if (mode === 'inline') {
      return { mode, analysis, uid, end, prefix };
    }

    const value = uid('v');
    const pendingFlag = pending && settled ? uid('pending') : null;
    const last = node.body[node.body.length - 1];
    const exit = mode === 'functionExit' ? createExitLabel(analysis, last, uid) : null;

    const returning = mode === 'deferred' && analysis.returns.length ? uid('returning') : null;

    return {
      mode,
      analysis,
      uid,
      end,
      prefix,
      singleImmediate,
      value,
      pendingFlag,
      returning,
      last,
      exit,
    };
  }

  /**
   * @param {InlineContext} ctx
   * @param {Statement[]} body
   */
  function emitInline({ prefix, end, uid }, body) {
    if (!body.length) {
      return [...prefix, expressionStatement(finish(end))];
    }

    if (!alwaysExits(body[body.length - 1])) {
      body.push(expressionStatement(finish(end)));
    }

    return [...prefix, buildDirectTry({ body, err: uid('e'), end: clone(end) })];
  }

  /**
   * @param {ExitContext} ctx
   * @param {Statement[]} body
   */
  function buildProtectedBody(ctx, body) {
    if (ctx.exit) {
      return [t.labeledStatement(ctx.exit, t.blockStatement(body))];
    }

    if (
      ctx.mode === 'functionExit' &&
      ctx.analysis.pending &&
      body.some((s) => t.isVariableDeclaration(s) && s.kind.endsWith('using'))
    ) {
      return [t.blockStatement(body)];
    }

    return body;
  }

  /**
   * @param {ExitContext} ctx
   * @param {Identifier} [failed]
   */
  function buildPendingCondition({ value, pendingFlag, end, analysis }, failed) {
    let test = canAwait({ value: clone(value) });

    if (pendingFlag) {
      test = t.logicalExpression('&&', clone(pendingFlag), test);
    }

    if (failed) {
      test = t.logicalExpression('&&', t.unaryExpression('!', clone(failed)), test);
    }

    return analysis.immediate ? test : t.logicalExpression('&&', clone(end), test);
  }

  /**
   * @param {ExitContext} ctx
   * @param {ExitBody} output
   * @returns {Statement[]}
   */
  function emitFunctionExit(ctx, output) {
    const { prefix, value, end, analysis } = ctx;
    const { body, errorId, locals } = output;

    if (analysis.pending) {
      const condition = buildPendingCondition(ctx);

      const pendingValue = asyncContext
        ? wrapAsyncContext(analysis.ends, clone(value))
        : clone(value);

      const resolve = t.assignmentExpression('=', clone(value), t.awaitExpression(pendingValue));
      body.push(t.ifStatement(condition, expressionStatement(resolve)));
    }

    if (ctx.singleImmediate) {
      return [
        ...prefix,
        t.variableDeclaration('let', locals),
        buildDirectTry({ body, err: errorId, end: clone(end) }),
        t.returnStatement(finish(end, clone(value))),
      ];
    }

    body.push(t.returnStatement(clone(value)));

    return emitDeferred(ctx, output);
  }

  /**
   * @param {ExitContext} ctx
   * @param {ExitBody} output
   * @returns {Statement[]}
   */
  function emitDeferred(ctx, { body, locals, errorId }) {
    const { uid, value, prefix, analysis } = ctx;
    const { starts, ends, immediate, pending } = analysis;
    const failed = uid('err');
    locals.push(declare(failed, t.booleanLiteral(false)));
    const cleanup = buildCleanup(starts, ends, value, failed, immediate, locals);
    cleanup.push(t.ifStatement(clone(failed), t.throwStatement(clone(value))));

    if (ctx.returning) {
      const mapped = clone(value);

      const returning = immediate
        ? clone(ctx.returning)
        : t.logicalExpression('&&', clone(ctx.returning), clone(ctx.end));

      if (analysis.async) {
        settledResults.add(mapped);
      }

      cleanup.push(t.ifStatement(returning, t.returnStatement(mapped)));
    } else if (ctx.mode === 'functionExit') {
      cleanup.push(t.returnStatement(clone(value)));
    }

    if (pending && ctx.mode === 'deferred') {
      const condition = buildPendingCondition(ctx, failed);
      cleanup.unshift(buildSettlement({ ends, value, failed, errorId, condition, cleanup }));
    }

    return [
      t.variableDeclaration('let', locals),
      ...prefix,
      buildDeferredTry({
        value: clone(value),
        failed: clone(failed),
        err: clone(errorId),
        body,
        cleanup,
      }),
    ];
  }

  /**
   * @param {BlockPath} block
   * @param {Set<ExpressionStatement>} calls
   */
  function instrument(block, calls) {
    const analysis = analyze(block, calls);
    const ctx = createBlockContext(block, analysis);
    rewriteReturns(ctx);
    const body = block.node.body.slice(analysis.immediate ? 1 : 0);

    if (ctx.mode === 'inline') {
      block.node.body = emitInline(ctx, body);

      return;
    }

    const state = ctx.pendingFlag ? [ctx.value, ctx.pendingFlag] : [ctx.value];

    if (ctx.returning) {
      state.push(ctx.returning);
    }

    guardTries(analysis.tries, state, ctx.uid);

    const output = {
      errorId: ctx.uid('e'),
      body: buildProtectedBody(ctx, body),
      locals: state.map((id) => declare(id)),
    };

    block.node.body =
      ctx.mode === 'functionExit' ? emitFunctionExit(ctx, output) : emitDeferred(ctx, output);
  }

  /**
   * @param {Identifier[]} ends
   * @param {Expression} expr
   * @param {number} [activeCount]
   */
  function wrapAsyncContext(ends, expr, activeCount = ends.length) {
    /** @type {Expression} */
    let callee = clone(ends[activeCount - 1]);

    for (let i = activeCount - 2; i >= 0; i -= 1) {
      callee = t.logicalExpression('||', callee, clone(ends[i]));
    }

    return t.callExpression(callee, [expr, t.nullLiteral()]);
  }

  /**
   * @param {ProgramPath} program
   * @param {Set<ExpressionStatement>} markers
   */
  function analyzeModule(program, markers) {
    const { starts, ends } = collectTrackers(program, markers);

    /** @type {import('@babel/core').Visitor} */
    const visitor = { Function: skipFunction };
    const suspended = attachAsyncContextVisitors(visitor, program, starts, ends);
    program.traverse(visitor);

    return suspended() ? { starts, ends } : null;
  }

  /** @param {ModuleContext} ctx */
  function flushModuleBody(ctx) {
    const { body, scope, ends, active, output } = ctx;

    if (!body.length) {
      return;
    }

    const err = scope.generateUidIdentifier('error');

    /** @type {Statement[]} */
    const failure = [];

    for (let i = active - 1; i >= 0; i -= 1) {
      const call = t.callExpression(clone(ends[i]), [clone(err), t.booleanLiteral(true)]);
      const mapped = t.assignmentExpression('=', clone(err), call);
      failure.push(t.ifStatement(clone(ends[i]), expressionStatement(mapped)));
    }

    failure.push(t.throwStatement(clone(err)));
    output.push(
      t.tryStatement(t.blockStatement(body), t.catchClause(err, t.blockStatement(failure))),
    );

    ctx.body = [];
  }

  /**
   * @param {ModuleContext} ctx
   * @param {Expression} expr
   * @param {string} [name]
   */
  function evaluateModuleInitializer(ctx, expr, name) {
    const { scope, output, body } = ctx;
    const temp = scope.generateUidIdentifier('init');
    output.push(t.variableDeclaration('let', [declare(temp)]));
    let value = expr;

    if (
      name &&
      (t.isArrowFunctionExpression(expr) ||
        ((t.isFunctionExpression(expr) || t.isClassExpression(expr)) && !expr.id))
    ) {
      const key = t.stringLiteral(name);
      value = t.memberExpression(
        t.objectExpression([t.objectProperty(key, expr, true)]),
        clone(key),
        true,
      );
    }

    body.push(expressionStatement(t.assignmentExpression('=', clone(temp), value)));

    flushModuleBody(ctx);

    return clone(temp);
  }

  /**
   * @param {ModuleContext} ctx
   * @param {import('@babel/types').VariableDeclaration['kind']} kind
   * @param {import('@babel/types').VariableDeclarator} item
   */
  function emitModuleBinding(ctx, kind, item) {
    const { output, body, scope } = ctx;

    if (!t.isObjectPattern(item.id) && !t.isArrayPattern(item.id)) {
      output.push(t.variableDeclaration(kind, [item]));

      return;
    }

    if (
      (kind === 'let' || kind === 'const') &&
      item.init &&
      t.isObjectPattern(item.id) &&
      item.id.properties.length &&
      item.id.properties.every(
        (p) =>
          t.isObjectProperty(p) &&
          !p.computed &&
          (t.isIdentifier(p.value) ||
            (t.isAssignmentPattern(p.value) && t.isIdentifier(p.value.left))),
      )
    ) {
      for (const p of item.id.properties) {
        if (!t.isObjectProperty(p)) {
          continue;
        }

        const def = t.isAssignmentPattern(p.value) ? p.value : null;
        const id = def ? def.left : p.value;

        if (!t.isIdentifier(id)) {
          continue;
        }

        const key =
          t.isNumericLiteral(p.key) || t.isStringLiteral(p.key) || t.isBigIntLiteral(p.key);

        if (!t.isExpression(p.key)) {
          throw new Error('Invalid binding key');
        }

        const read = t.memberExpression(clone(item.init), clone(p.key), key);
        let init = evaluateModuleInitializer(ctx, read);

        if (def) {
          const value = t.memberExpression(
            t.objectExpression([t.objectProperty(t.stringLiteral(id.name), def.right, true)]),
            t.stringLiteral(id.name),
            true,
          );

          const missing = t.binaryExpression('===', clone(init), undef());
          init = evaluateModuleInitializer(ctx, t.conditionalExpression(missing, value, init));
        }

        output.push(t.variableDeclaration(kind, [declare(clone(id), init)]));
      }

      return;
    }

    const names = Object.keys(t.getBindingIdentifiers(item.id));

    if (kind === 'let' && names.length && item.init) {
      output.push(
        t.variableDeclaration(
          'let',
          names.map((name) => declare(t.identifier(name))),
        ),
      );
      body.push(expressionStatement(t.assignmentExpression('=', item.id, item.init)));

      return;
    }

    body.push(t.variableDeclaration(kind, [item]));

    if (kind === 'var') {
      return;
    }

    const bindings = [];

    for (const name of names) {
      const temp = scope.generateUidIdentifier(name);
      output.push(t.variableDeclaration('let', [declare(temp)]));
      body.push(expressionStatement(t.assignmentExpression('=', clone(temp), t.identifier(name))));
      bindings.push(declare(t.identifier(name), clone(temp)));
    }

    flushModuleBody(ctx);

    if (bindings.length) {
      output.push(t.variableDeclaration(kind, bindings));
    }
  }

  /**
   * @param {ModuleContext} ctx
   * @param {import('@babel/types').VariableDeclaration} decl
   * @param {boolean} named
   */
  function emitModuleVariables(ctx, decl, named) {
    if (named) {
      for (const name of Object.keys(t.getBindingIdentifiers(decl))) {
        ctx.exports.push(t.exportSpecifier(t.identifier(name), t.identifier(name)));
      }
    }

    for (const item of decl.declarations) {
      if (item.init) {
        const name = t.isIdentifier(item.id) ? item.id.name : undefined;
        item.init = evaluateModuleInitializer(ctx, item.init, name);
      } else {
        flushModuleBody(ctx);
      }

      emitModuleBinding(ctx, decl.kind, item);
    }
  }

  /**
   * @param {ModuleContext} ctx
   * @param {import('@babel/types').ClassDeclaration} decl
   * @param {boolean} named
   * @param {boolean} isDefault
   */
  function emitModuleClass(ctx, decl, named, isDefault) {
    const { output, exports } = ctx;
    const { id } = decl;
    const init = evaluateModuleInitializer(ctx, t.toExpression(decl), 'default');

    if (id) {
      const binding = t.variableDeclaration('let', [declare(clone(id), init)]);
      output.push(binding);

      if (named || isDefault) {
        exports.push(t.exportSpecifier(clone(id), t.identifier(isDefault ? 'default' : id.name)));
      }
    } else {
      output.push(t.exportDefaultDeclaration(init));
    }
  }

  /**
   * @param {ModuleContext} ctx
   * @param {Statement} stmt
   */
  function emitModuleStatement(ctx, stmt) {
    const named = t.isExportNamedDeclaration(stmt);
    const isDefault = t.isExportDefaultDeclaration(stmt);
    const decl = named || isDefault ? stmt.declaration : stmt;

    if (t.isVariableDeclaration(decl) && !decl.declare) {
      emitModuleVariables(ctx, decl, named);
    } else if (t.isClassDeclaration(decl) && !decl.declare) {
      emitModuleClass(ctx, decl, named, isDefault);
    } else if (isDefault && t.isExpression(decl)) {
      const init = evaluateModuleInitializer(ctx, decl, 'default');
      const snapshot = ctx.scope.generateUidIdentifier('default');
      ctx.output.push(t.variableDeclaration('const', [declare(snapshot, init)]));
      ctx.exports.push(t.exportSpecifier(clone(snapshot), t.identifier('default')));
    } else if (t.isDeclaration(stmt)) {
      ctx.output.push(stmt);
    } else {
      ctx.body.push(stmt);
    }
  }

  /**
   * ESM declarations must stay in the module's lexical scope. Protect their
   * initializers in place, keeping the original binding and initialization order.
   * @param {ProgramPath} program
   * @param {Set<ExpressionStatement>} markers
   */
  function instrumentModule(program, markers) {
    const analysis = analyzeModule(program, markers);

    if (!analysis) {
      return;
    }

    const { node, scope } = program;
    const { starts, ends } = analysis;
    const first = node.body.indexOf(starts[0]);
    const output = node.body.slice(0, first);

    /** @type {ModuleContext} */
    const ctx = { scope, ends, active: 0, output, body: [], exports: [] };
    output.push(
      t.variableDeclaration(
        'let',
        ends.map((end) => declare(end)),
      ),
    );

    for (const stmt of node.body.slice(first)) {
      if (t.isExpressionStatement(stmt) && stmt === starts[ctx.active]) {
        stmt.expression = t.assignmentExpression('=', clone(ends[ctx.active++]), stmt.expression);
        ctx.body.push(stmt);
      } else {
        emitModuleStatement(ctx, stmt);
      }
    }

    flushModuleBody(ctx);

    if (ctx.exports.length) {
      output.splice(first, 0, t.exportNamedDeclaration(null, ctx.exports));
    }

    for (let i = ends.length - 1; i >= 0; i -= 1) {
      output.push(expressionStatement(finish(ends[i])));
    }

    node.body = output;
  }

  /** @param {ProgramPath} program */
  function getTrackerBinding(program) {
    const binding = program.scope.getBinding(functionName);

    if (!binding) {
      return null;
    }

    const { parentPath: source } = binding.path;

    if (!source || !source.isImportDeclaration()) {
      return null;
    }

    if (source.node.source.value !== moduleName) {
      return null;
    }

    if (source.node.importKind === 'type') {
      return null;
    }

    if (binding.path.isImportSpecifier() && binding.path.node.importKind === 'type') {
      return null;
    }

    return binding;
  }

  /** @param {BlockPath} block */
  function getBlockDepth(block) {
    let depth = 0;
    let current = /** @type {import('@babel/core').NodePath | null} */ (block);

    while (current) {
      depth += 1;
      current = current.parentPath;
    }

    return depth;
  }

  /**
   * @param {ProgramPath} program
   * @param {NonNullable<ReturnType<typeof getTrackerBinding>>} binding
   * @returns {TrackingSites}
   */
  function collectTrackingSites(program, binding) {
    /** @type {TrackingSites} */
    const sites = { moduleStarts: new Set(), blocks: new Map(), calls: new Set() };
    const { moduleStarts, blocks, calls } = sites;

    for (const ref of binding.referencePaths) {
      const call = ref.parentPath;

      if (ref.key !== 'callee' || !call || !call.isCallExpression()) {
        continue;
      }

      const stmt = call.parentPath;

      if (!stmt.isExpressionStatement()) {
        continue;
      }

      const block = stmt.parentPath;

      if (block === program) {
        moduleStarts.add(stmt.node);
      } else if (block && block.isBlockStatement()) {
        if (!blocks.has(block)) {
          blocks.set(block, getBlockDepth(block));
        }

        calls.add(stmt.node);
      }
    }

    return sites;
  }

  /** @param {TrackingSites} sites */
  function instrumentBlocks({ blocks, calls }) {
    const ordered = [...blocks].sort(([, a], [, b]) => b - a);

    for (const [block] of ordered) {
      instrument(block, calls);
      const { body } = block.node;
      const wrapper = body[body.length - 1];

      if (t.isTryStatement(wrapper)) {
        generatedTries.add(wrapper);
      }
    }
  }

  /** @param {ProgramPath} program */
  function Program(program) {
    const binding = getTrackerBinding(program);

    if (!binding) {
      return;
    }

    const sites = collectTrackingSites(program, binding);

    if (!sites.blocks.size && !sites.moduleStarts.size) {
      return;
    }

    instrumentBlocks(sites);

    if (sites.moduleStarts.size) {
      instrumentModule(program, sites.moduleStarts);
    }

    program.scope.crawl();
  }

  return {
    name: 'babel-plugin-function-tracker',
    visitor: { Program },
  };
}
