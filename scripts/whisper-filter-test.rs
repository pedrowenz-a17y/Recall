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
    let (filtered, context) = denoise::prepare(&block);
    eprintln!("{context}");
    std::io::stdout().write_all(&filtered).unwrap();
}
