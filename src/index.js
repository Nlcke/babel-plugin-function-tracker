/**
 * @typedef Options
 * @property {string} functionName Local identifier of the imported tracker function.
 * @property {string} moduleName Module specifier from which the tracker is imported.
 */

/**
 * @param {{
 *   types: typeof import('@babel/types'),
 *   template: typeof import('@babel/core')['template']
 * }} api
 * @param {Options} options
 * @returns {import('@babel/core').PluginObj}
 */
export default function plugin({ types: t, template }, options) {
  /** @typedef {import('@babel/types').Node} Node */
  /** @typedef {import('@babel/types').Statement} Statement */
  /** @typedef {import('@babel/types').Expression} Expression */
  /** @typedef {import('@babel/types').BlockStatement} BlockStatement */
  /** @typedef {import('@babel/types').ExpressionStatement} ExpressionStatement */
  /** @typedef {import('@babel/types').FunctionDeclaration} FunctionDeclaration */
  /** @typedef {import('@babel/types').ReturnStatement} ReturnStatement */
  /** @typedef {import('@babel/core').NodePath<BlockStatement>} BlockPath */
  /** @typedef {import('@babel/core').NodePath<ReturnStatement>} ReturnPath */

  const { functionName, moduleName } = options || {};

  if (typeof functionName !== 'string' || typeof moduleName !== 'string') {
    throw new Error(
      'babel-plugin-function-tracker requires string options "functionName" and "moduleName".',
    );
  }

  const { cloneNode: clone, variableDeclarator: declare, expressionStatement } = t;
  const undef = () => t.unaryExpression('void', t.numericLiteral(0));
  const clear = template.statement('VALUE = void 0;');
  const direct = template.statement('try { BODY; } catch (ERR) { throw END(ERR, true); }');

  const savePending = template.statements(
    'const SAVED = VALUE; VALUE = void 0; BODY; VALUE = SAVED;',
  );

  const canAwait = template.expression(
    'VALUE !== null && (typeof VALUE === "object" || typeof VALUE === "function")',
  );

  const wrappers = new WeakSet();
  const onError = 'catch (ERR) { FAILED = true; VALUE = ERR; throw ERR; }';
  const deferred = template.statement(`try { BODY; } ${onError} finally { CLEANUP; }`);
  const nestedReturn = template.statement('return (async () => { BODY; })();');

  const awaitResult = template.statement(
    'try { return END(await VALUE, false); } catch (ERR) { throw END(ERR, true); }',
    { allowAwaitOutsideFunction: true },
  );

  const awaitMany = template.statement(
    `try { return VALUE = await VALUE; } ${onError} finally { CLEANUP; }`,
    { allowAwaitOutsideFunction: true },
  );

  /** @param {Node} arg */
  const primitive = (arg) =>
    t.isLiteral(arg) && !t.isTemplateLiteral(arg) && !t.isRegExpLiteral(arg);

  /** @param {Expression | null | undefined} arg */
  const needsAwait = (arg) => arg && !primitive(arg) && !t.isAwaitExpression(arg);

  /**
   * @param {Statement | null | undefined} stmt
   * @returns {boolean}
   */
  function exits(stmt) {
    if (t.isBlockStatement(stmt)) return exits(stmt.body[stmt.body.length - 1]);
    if (t.isIfStatement(stmt)) return exits(stmt.consequent) && exits(stmt.alternate);

    return t.isReturnStatement(stmt) || t.isThrowStatement(stmt);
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
    const starts = node.body.filter((s) => t.isExpressionStatement(s)).filter((s) => calls.has(s));
    const first = starts[0].expression;

    const immediate =
      node.body[0] === starts[0] && t.isCallExpression(first) && first.arguments.every(primitive);

    let inline = immediate && starts.length === 1 && (!async || block.parentPath.isFunction());
    const labels = /** @type {Set<string>} */ (new Set());
    const returns = /** @type {ReturnPath[]} */ ([]);

    const tries =
      /** @type {Array<{ handler: BlockStatement | undefined, finalizer: BlockStatement | undefined }>} */ ([]);

    /** @param {BlockStatement | null | undefined} body */
    const preserve = (body) => (body && !t.isReturnStatement(body.body[0]) ? body : undefined);
    block.traverse({
      enter(path) {
        const child = path.node;

        if (t.isFunction(child)) {
          path.skip();

          return;
        }

        if (!fn && (t.isAwaitExpression(child) || (t.isForOfStatement(child) && child.await))) {
          const stmt = path.find((p) => p.parentPath === block);

          if (stmt && Number(stmt.key) > node.body.indexOf(starts[0])) {
            throw path.buildCodeFrameError('Tracking cannot span top-level await.');
          }
        }

        if (path.isReturnStatement()) returns.push(path);
        if (t.isLabeledStatement(child)) labels.add(child.label.name);

        if (t.isTryStatement(child)) {
          if (!wrappers.has(child)) {
            tries.push({
              handler: preserve(child.handler && child.handler.body),
              finalizer: preserve(child.finalizer),
            });
          }

          if (async || child.finalizer) inline = false;
        }

        if (
          t.isBreakStatement(child) ||
          t.isContinueStatement(child) ||
          t.isForOfStatement(child)
        ) {
          inline = false;
        }

        if (t.isVariableDeclaration(child) && child.kind.endsWith('using')) inline = false;
      },
    });

    return { async, inline, immediate, starts, returns, tries, labels };
  }

  /**
   * A function body permits duplicate functions and var redeclarations. Keep the
   * last definition as a mutable, hoisted var when moving into a try block.
   * @param {BlockPath} block
   */
  function preserveDeclarations(block) {
    const { node, scope, parentPath } = block;
    if (!parentPath.isFunction()) return;
    const hoisted = /** @type {Map<string, FunctionDeclaration>} */ (new Map());

    const body = node.body.filter((statement) => {
      if (!t.isFunctionDeclaration(statement) || !statement.id) return true;
      const { name } = statement.id;
      const binding = scope.getOwnBinding(name);
      if (!binding) return true;

      const repeated = binding.constantViolations.some(
        (path) => path.isFunctionDeclaration() || path.isVariableDeclarator(),
      );

      if (binding.kind !== 'var' && !repeated) return true;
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
   * @param {BlockPath} block
   * @param {Set<ExpressionStatement>} calls
   */
  function instrument(block, calls) {
    const { async, inline, immediate, starts, returns, tries, labels } = analyze(block, calls);
    const { node, scope } = block;
    const uid = scope.generateUidIdentifier.bind(scope);
    const ends = starts.map(() => uid('end'));
    const [end] = ends;

    const prefix = immediate
      ? [t.variableDeclaration('const', [declare(end, starts[0].expression)])]
      : [];

    /** @param {Expression} [arg] */
    const finish = (arg = undef()) => t.callExpression(clone(end), [arg, t.booleanLiteral(false)]);
    const value = inline ? null : uid('v');
    const single = immediate && ends.length === 1;
    const pending = async && !inline && returns.some((path) => needsAwait(path.node.argument));
    const functionExit = !inline && block.parentPath.isFunction() && (single || pending);
    const last = node.body[node.body.length - 1];
    const loop = t.isForOfStatement(last) ? last.body : null;

    const needsLabel =
      functionExit &&
      returns.some(
        ({ node: result, parent }) =>
          result !== last && result !== loop && !(t.isBlockStatement(loop) && parent === loop),
      );

    let exit = needsLabel ? uid('exit') : null;
    while (exit && labels.has(exit.name)) exit = uid('exit');

    for (const path of returns) {
      const result = path.node;
      let arg = result.argument || undef();

      if (async && inline && needsAwait(result.argument)) {
        arg = t.awaitExpression(arg);
      }

      if (value) {
        if (
          t.isArrowFunctionExpression(arg) ||
          ((t.isFunctionExpression(arg) || t.isClassExpression(arg)) && !arg.id)
        ) {
          arg = t.sequenceExpression([t.numericLiteral(0), arg]);
        }

        const save = t.assignmentExpression('=', clone(value), arg);
        if (!functionExit) result.argument = save;
        else if (result === last) path.replaceWith(expressionStatement(save));
        else
          path.replaceWithMultiple([
            expressionStatement(save),
            t.breakStatement(exit && clone(exit)),
          ]);
      } else result.argument = finish(arg);
    }

    const body = node.body.slice(immediate ? 1 : 0);

    if (!value) {
      if (!body.length) node.body = [...prefix, expressionStatement(finish())];
      else {
        if (!exits(body[body.length - 1])) body.push(expressionStatement(finish()));
        node.body = [...prefix, direct({ BODY: body, ERR: uid('e'), END: clone(end) })];
      }

      return;
    }

    for (const { handler, finalizer } of tries) {
      if (handler) handler.body.unshift(clear({ VALUE: clone(value) }));

      if (finalizer) {
        const saved = { SAVED: uid('p'), VALUE: clone(value) };
        finalizer.body = savePending({ ...saved, BODY: finalizer.body });
      }
    }

    const caught = uid('e');
    const protectedBody = exit ? [t.labeledStatement(exit, t.blockStatement(body))] : body;

    if (functionExit) {
      if (pending) {
        const test = canAwait({ VALUE: clone(value) });
        const condition = immediate ? test : t.logicalExpression('&&', clone(end), test);
        const resolve = t.assignmentExpression('=', clone(value), t.awaitExpression(clone(value)));

        protectedBody.push(t.ifStatement(condition, expressionStatement(resolve)));
      }

      if (single) {
        node.body = [
          ...prefix,
          t.variableDeclaration('let', [declare(value)]),
          direct({ BODY: protectedBody, ERR: caught, END: clone(end) }),
          t.returnStatement(finish(clone(value))),
        ];

        return;
      }

      protectedBody.push(t.returnStatement(clone(value)));
    }

    const failed = uid('err');
    const locals = [declare(value), declare(failed, t.booleanLiteral(false))];
    const cleanup = /** @type {Statement[]} */ ([]);

    for (let i = ends.length - 1; i >= 0; i -= 1) {
      const id = ends[i];
      const args = [clone(value), clone(failed)];
      const call = expressionStatement(t.callExpression(clone(id), args));

      if (immediate && i === 0) cleanup.push(call);
      else {
        locals.push(declare(id));
        const start = starts[i];
        start.expression = t.assignmentExpression('=', clone(id), start.expression);
        cleanup.push(t.ifStatement(clone(id), call));
      }
    }

    const ids = () => ({ VALUE: clone(value), FAILED: clone(failed), ERR: clone(caught) });

    if (pending && !functionExit) {
      const test = t.logicalExpression(
        '&&',
        t.unaryExpression('!', clone(failed)),
        canAwait({ VALUE: clone(value) }),
      );

      const condition = immediate ? test : t.logicalExpression('&&', clone(end), test);

      const settlement =
        ends.length === 1
          ? awaitResult({ END: clone(end), VALUE: clone(value), ERR: clone(caught) })
          : awaitMany({ ...ids(), CLEANUP: cleanup.map((s) => clone(s)) });

      cleanup.unshift(t.ifStatement(condition, nestedReturn({ BODY: settlement })));
    }

    node.body = [
      t.variableDeclaration('let', locals),
      ...prefix,
      deferred({ ...ids(), BODY: protectedBody, CLEANUP: cleanup }),
    ];
  }

  return {
    name: 'babel-plugin-function-tracker',
    visitor: {
      Program(program) {
        const binding = program.scope.getBinding(functionName);
        if (!binding) return;
        const { parentPath: source } = binding.path;
        if (!source || !source.isImportDeclaration()) return;
        if (source.node.source.value !== moduleName) return;
        if (source.node.importKind === 'type') return;
        if (binding.path.isImportSpecifier() && binding.path.node.importKind === 'type') return;
        const blocks = /** @type {Map<BlockPath, number>} */ (new Map());
        const calls = /** @type {Set<ExpressionStatement>} */ (new Set());
        binding.referencePaths.forEach((ref) => {
          const call = ref.parentPath;
          if (ref.key !== 'callee' || !call || !call.isCallExpression()) return;
          const stmt = call.parentPath;
          const block = stmt.parentPath;

          if (stmt.isExpressionStatement() && block && block.isBlockStatement()) {
            blocks.set(block, block.getAncestry().length);
            calls.add(stmt.node);
          }
        });
        if (!blocks.size) return;
        const ordered = [...blocks].sort(([, a], [, b]) => b - a);

        for (const [block] of ordered) {
          instrument(block, calls);
          const { body } = block.node;
          const wrapper = body[body.length - 1];
          if (t.isTryStatement(wrapper)) wrappers.add(wrapper);
        }

        program.scope.crawl();
      },
    },
  };
}
