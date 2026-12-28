// Run only on synthetic fixtures in the Windows comparison workflow.
#[path = "../crates/recall-core/src/whisper/denoise.rs"]
mod denoise;

fn main() {
    use std::io::{Read, Write};
    let mut block = Vec::new();
    std::io::stdin()
        .take(640001)
        .read_to_end(&mut block)
        .unwrap();
    assert!(block.len() <= 640000);
    let method = std::env::args()
        .nth(1)
        .map(|v| v.parse().unwrap())
        .unwrap_or(0);
    std::io::stdout()
        .write_all(&denoise::suppress(&block, method))
        .unwrap();
}
