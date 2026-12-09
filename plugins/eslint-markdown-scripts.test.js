import markdown from '@eslint/markdown'
import { RuleTester } from 'eslint'
import { describe, it } from 'vitest'
import plugin from './eslint-markdown-scripts.js'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

const ruleTester = new RuleTester({
	plugins: { markdown },
	language: 'markdown/commonmark'
})

const error = { messageId: 'noScriptWithSrc' }

ruleTester.run('no-script-with-src', plugin.rules['no-script-with-src'], {
	valid: [
		'<div><script src="a.js"></script></div>',
		'<script>inline()</script>',
		'<!-- <script src="a.js"></script> -->'
	],
	invalid: [
		{ code: '<script src="a.js"></script>', errors: [error] },
		{ code: '<!-- note --><script src="a.js"></script>', errors: [error] },
		// One HTML block (it starts with a comment). The browser ends the bogus
		// comment `<!<!-- x -->` at its first `>`, so the script after it is live
		// and must still be reported.
		{
			code: '<!-- a --><!<!-- x -->-- <script src="a.js"></script> -->',
			errors: [error]
		}
	]
})
