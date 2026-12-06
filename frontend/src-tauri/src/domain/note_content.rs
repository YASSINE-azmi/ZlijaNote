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
    /// Elements already reported at their start tag; their end tags add nothing new.
    reported: RefCell<Vec<String>>,
}

impl TokenSink for TagChecker {
    type Handle = ();

    fn process_token(&self, token: Token, line: u64) -> TokenSinkResult<()> {
        if let Token::TagToken(tag) = token {
            let name = tag.name.to_string();
            if tag.kind == TagKind::EndTag && self.reported.borrow().contains(&name) {
                return TokenSinkResult::Continue;
            }
            let problems = tag_problems(&tag);
            if tag.kind == TagKind::StartTag && !problems.is_empty() {
                self.reported.borrow_mut().push(name);
            }
            for problem in problems {
                self.problems
                    .borrow_mut()
                    .push(format!("HTML line {line}: {problem}"));
            }
        }
        TokenSinkResult::Continue
    }
}

/// What to do instead of an unsupported element, in plain words (RFC-0011, UX #3).
fn suggestion(name: &str) -> &'static str {
    match name {
        "b" => "use <strong> for bold text",
        "i" => "use <em> for italic text",
        "u" => "use a <span> with the CSS text-decoration: underline",
        "s" | "strike" | "del" => "use a <span> with the CSS text-decoration: line-through",
        "font" | "center" => "use CSS (in the CSS tab) for fonts and alignment",
        "script" | "noscript" => "notes can't run JavaScript",
        "style" => "put CSS in the CSS tab instead",
        "iframe" | "embed" | "object" => "embedded pages aren't supported yet",
        "html" | "head" | "body" | "title" | "meta" => {
            "ZlijaNote manages the page around your content; write only what goes inside <body>"
        }
        "form" | "select" | "textarea" => "forms aren't supported in notes",
        _ => "it isn't in the list of supported tags (headings, text, lists, links, images, tables, code)",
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
        return vec![format!("{shown} isn't supported: {}", suggestion(name))];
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
                "{shown}: remove \"{attr_name}\": notes can't run JavaScript"
            ));
        } else if value.to_ascii_lowercase().starts_with("javascript:") {
            problems.push(format!(
                "{shown}: javascript: links can't be used; link to a note or a web page"
            ));
        }
    }

    let input_type = tag
        .attrs
        .iter()
        .find(|a| &*a.name.local == "type")
        .map(|a| a.value.trim().to_ascii_lowercase());
    if name == "input" && input_type.as_deref() != Some("checkbox") {
        problems.push(
            "<input> can only be a checkbox: add type=\"checkbox\" or use the Checklist block"
                .to_string(),
        );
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
        problems.push("CSS: \"</style\" can't be used inside CSS".to_string());
    }

    while let Some(c) = chars.next() {
        match c {
            '\n' => line += 1,
            '{' => open_braces.push(line),
            '}' => {
                if open_braces.pop().is_none() {
                    problems.push(format!(
                        "CSS line {line}: \"}}\" has no matching \"{{\": remove it, or add the rule's \"{{\""
                    ));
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
                    problems.push(format!(
                        "CSS line {start}: a comment is never closed: end it with */"
                    ));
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
                    problems.push(format!(
                        "CSS line {start}: text in quotes is never closed: add the closing quote"
                    ));
                }
            }
            _ => {}
        }
    }

    for start in open_braces {
        problems.push(format!(
            "CSS line {start}: \"{{\" is never closed: add \"}}\" to end the rule"
        ));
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
                "HTML line 2: <script> isn't supported: notes can't run JavaScript",
                "HTML line 3: <p>: remove \"onclick\": notes can't run JavaScript",
                "HTML line 4: <input> can only be a checkbox: add type=\"checkbox\" or use the Checklist block",
                "HTML line 5: <a>: javascript: links can't be used; link to a note or a web page",
                "HTML line 6: <iframe> isn't supported: embedded pages aren't supported yet",
            ]
        );
        assert_eq!(
            html_problems("<b>bold</b>"),
            ["HTML line 1: <b> isn't supported: use <strong> for bold text"]
        );
        // A closing tag with no reported opening one is still worth a message.
        assert_eq!(
            html_problems("</body><p>"),
            ["HTML line 1: </body> isn't supported: ZlijaNote manages the page around your content; write only what goes inside <body>"]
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
            ["CSS line 1: \"{\" is never closed: add \"}\" to end the rule"]
        );
        assert_eq!(
            css_problems("\n}"),
            ["CSS line 2: \"}\" has no matching \"{\": remove it, or add the rule's \"{\""]
        );
        assert_eq!(
            css_problems("/* x"),
            ["CSS line 1: a comment is never closed: end it with */"]
        );
        assert_eq!(
            css_problems(".a { content: \"x }\n"),
            [
                "CSS line 1: text in quotes is never closed: add the closing quote",
                "CSS line 1: \"{\" is never closed: add \"}\" to end the rule"
            ]
        );
        assert_eq!(
            css_problems("</style><script>"),
            ["CSS: \"</style\" can't be used inside CSS"]
        );
    }
}
