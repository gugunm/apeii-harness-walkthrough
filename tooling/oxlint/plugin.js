// oxfmt cannot add blank lines, and oxlint has no builtin padding rule, so this is a custom one.
const rule = {
  meta: { type: 'layout', fixable: 'whitespace' },
  create(context) {
    const text = context.sourceCode.getText()
    const lines = text.split('\n')
    const lineStart = (line) => lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0)

    return {
      IfStatement(node) {
        const parent = node.parent
        // `else if` belongs to its parent if; only pad statements that sit in a list.
        const list = Array.isArray(parent?.body) ? parent.body : parent?.consequent

        if (!Array.isArray(list)) return

        const i = list.indexOf(node)

        // A comment directly above the if is part of it, so the blank line goes above the comment.
        let top = node.loc.start.line
        while (top > 1 && lines[top - 2].trim().startsWith('//')) top--

        if (i > 0 && top - list[i - 1].loc.end.line < 2) {
          context.report({
            node,
            message: 'Expected a blank line before `if`.',
            fix: (fixer) => fixer.insertTextAfterRange([lineStart(top), lineStart(top)], '\n'),
          })
        }

        const next = list[i + 1]

        if (next && next.loc.start.line - node.loc.end.line < 2) {
          const at = lineStart(node.loc.end.line + 1)

          context.report({
            node,
            message: 'Expected a blank line after `if`.',
            fix: (fixer) => fixer.insertTextAfterRange([at, at], '\n'),
          })
        }
      },
    }
  },
}

// `...(cond && {...})` and `...(cond ? {...} : {})` hide whether a key exists; build the object in steps instead.
const noConditionalSpread = {
  meta: { type: 'suggestion' },
  create(context) {
    const check = (node) => {
      const arg = node.argument

      if (
        arg.type === 'ConditionalExpression' ||
        (arg.type === 'LogicalExpression' && arg.operator !== '??')
      ) {
        context.report({
          node,
          message: 'Avoid conditional spread; assign the key conditionally instead.',
        })
      }
    }

    return { SpreadElement: check }
  },
}

export default {
  meta: { name: 'apeii' },
  rules: { 'padding-around-if': rule, 'no-conditional-spread': noConditionalSpread },
}
