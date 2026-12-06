//! Rules for the HTML and CSS a user writes in Code mode (RFC-0005).
//! Each problem names its line so the editor can point at it.

use std::cell::RefCell;

use html5ever::tendril::StrTendril;
use html5ever::tokenizer::{
    BufferQueue, Tag, TagKind, Token, TokenSink, TokenSinkResult, Tokenizer, TokenizerOpts,
};

/// The v0.1 whitelist from `docs/file-format.md`. `iframe` is left out: it is only
/// allowed through the Embed block (milestone 7).
const ALLOWED_TAGS: &[&str] = &[
    "main",
    "section",
    "div",
    "article",
    "header",
    "footer",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "span",
    "strong",
    "em",
    "mark",
    "small",
    "blockquote",
    "hr",
    "br",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "pre",
    "code",
    "button",
    "input",
    "label",
];

/// Problems in the `<body>` HTML, one message per problem, e.g. `HTML line 3: <script> is not allowed`.
pub fn html_problems(html: &str) -> Vec<String> {
    let sink = TagChecker::default();
    let tokenizer = Tokenizer::new(sink, TokenizerOpts::default());
    let input = BufferQueue::default();
    input.push_back(StrTendril::from(html));
    let _ = tokenizer.feed(&input);
    tokenizer.end();
    tokenizer.sink.problems.into_inner()
}

#[derive(Default)]
struct TagChecker {
    problems: RefCell<Vec<String>>,
}

impl TokenSink for TagChecker {
    type Handle = ();

    fn process_token(&self, token: Token, line: u64) -> TokenSinkResult<()> {
        if let Token::TagToken(tag) = token {
            for problem in tag_problems(&tag) {
                self.problems
                    .borrow_mut()
                    .push(format!("HTML line {line}: {problem}"));
            }
        }
        TokenSinkResult::Continue
    }
}

fn tag_problems(tag: &Tag) -> Vec<String> {
    // The tokenizer already lowercases tag and attribute names.
    let name: &str = &tag.name;
    let shown = match tag.kind {
        TagKind::StartTag => format!("<{name}>"),
        TagKind::EndTag => format!("</{name}>"),
    };

    if !ALLOWED_TAGS.contains(&name) {
        return vec![format!("{shown} is not allowed")];
    }
    if tag.kind == TagKind::EndTag {
        return Vec::new();
    }

    let mut problems = Vec::new();
    for a in &tag.attrs {
        let attr_name: &str = &a.name.local;
        let value: String = a.value.chars().filter(|c| !c.is_whitespace()).collect();
        if attr_name.starts_with("on") {
            problems.push(format!(
                "{shown}: event attribute \"{attr_name}\" is not allowed"
            ));
        } else if value.to_ascii_lowercase().starts_with("javascript:") {
            problems.push(format!("{shown}: javascript: links are not allowed"));
        }
    }

    let input_type = tag
        .attrs
        .iter()
        .find(|a| &*a.name.local == "type")
        .map(|a| a.value.trim().to_ascii_lowercase());
    if name == "input" && input_type.as_deref() != Some("checkbox") {
        problems.push("only <input type=\"checkbox\"> is allowed".to_string());
    }

    problems
}

/// Problems in the CSS: unbalanced braces, unclosed comments or strings, and `</style>`,
/// which would end the style block early.
///
/// shortcut: checks structure only, not property names or values; use a real CSS parser
/// (cssparser) if users need finer messages.
pub fn css_problems(css: &str) -> Vec<String> {
    let mut problems = Vec::new();
    let mut open_braces: Vec<usize> = Vec::new();
    let mut line = 1;
    let mut chars = css.chars().peekable();

    if css.to_ascii_lowercase().contains("</style") {
        problems.push("CSS: \"</style\" is not allowed in CSS".to_string());
    }

    while let Some(c) = chars.next() {
        match c {
            '\n' => line += 1,
            '{' => open_braces.push(line),
            '}' => {
                if open_braces.pop().is_none() {
                    problems.push(format!("CSS line {line}: \"}}\" has no matching \"{{\""));
                }
            }
            '/' if chars.peek() == Some(&'*') => {
                let start = line;
                chars.next();
                let mut closed = false;
                while let Some(c) = chars.next() {
                    if c == '\n' {
                        line += 1;
                    } else if c == '*' && chars.peek() == Some(&'/') {
                        chars.next();
                        closed = true;
                        break;
                    }
                }
                if !closed {
                    problems.push(format!("CSS line {start}: comment is never closed"));
                }
            }
            '"' | '\'' => {
                let start = line;
                let mut closed = false;
                while let Some(s) = chars.next() {
                    match s {
                        '\\' => {
                            if chars.next() == Some('\n') {
                                line += 1;
                            }
                        }
                        '\n' => {
                            line += 1;
                            break;
                        }
                        s if s == c => {
                            closed = true;
                            break;
                        }
                        _ => {}
                    }
                }
                if !closed {
                    problems.push(format!("CSS line {start}: text in quotes is never closed"));
                }
            }
            _ => {}
        }
    }

    for start in open_braces {
        problems.push(format!("CSS line {start}: \"{{\" is never closed"));
    }

    problems
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_whitelisted_html_has_no_problems() {
        let html = r#"
<main class="x"><h1 style="color: red">Hi</h1>
<p>a <a href="./other.html">link</a><br><img src="a.png" alt=""></p>
<label><input type="checkbox" checked> done</label>
<!-- <script> in a comment is fine -->
</main>"#;
        assert_eq!(html_problems(html), Vec::<String>::new());
    }

    #[test]
    fn test_html_problems_name_the_line() {
        let html = "<p>ok</p>\n<script>alert(1)</script>\n<p onclick=\"x()\">\n<input type=text>\n<a href=' javascript:x'>a</a>\n<iframe></iframe>";

        assert_eq!(
            html_problems(html),
            [
                "HTML line 2: <script> is not allowed",
                "HTML line 2: </script> is not allowed",
                "HTML line 3: <p>: event attribute \"onclick\" is not allowed",
                "HTML line 4: only <input type=\"checkbox\"> is allowed",
                "HTML line 5: <a>: javascript: links are not allowed",
                "HTML line 6: <iframe> is not allowed",
                "HTML line 6: </iframe> is not allowed",
            ]
        );
        assert_eq!(
            html_problems("</body><p>"),
            ["HTML line 1: </body> is not allowed"]
        );
    }

    #[test]
    fn test_valid_css_has_no_problems() {
        let css =
            ".a { content: \"}\"; }\n/* { */\n@media (min-width: 1px) { .b { color: red } }\n";
        assert_eq!(css_problems(css), Vec::<String>::new());
    }

    #[test]
    fn test_css_problems_name_the_line() {
        assert_eq!(
            css_problems(".a {\ncolor: red;\n"),
            ["CSS line 1: \"{\" is never closed"]
        );
        assert_eq!(
            css_problems("\n}"),
            ["CSS line 2: \"}\" has no matching \"{\""]
        );
        assert_eq!(
            css_problems("/* x"),
            ["CSS line 1: comment is never closed"]
        );
        assert_eq!(
            css_problems(".a { content: \"x }\n"),
            [
                "CSS line 1: text in quotes is never closed",
                "CSS line 1: \"{\" is never closed"
            ]
        );
        assert_eq!(
            css_problems("</style><script>"),
            ["CSS: \"</style\" is not allowed in CSS"]
        );
    }
}
