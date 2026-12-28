// Mono 16 kHz. No learned state crosses a block, input source or session.
use std::{borrow::Cow, f32::consts::PI};

const N: usize = 512; // 32 ms
const HOP: usize = N / 2;
type Spectrum = [(f32, f32); N];

fn transform(x: &mut Spectrum, inverse: bool) {
    for i in 0..N {
        let j = i.reverse_bits() >> (usize::BITS - N.ilog2());
        if i < j {
            x.swap(i, j);
        }
    }
    let mut width = 2;
    while width <= N {
        let half = width / 2;
        let angle = if inverse { PI } else { -PI } / half as f32;
        for k in 0..half {
            let (sin, cos) = (k as f32 * angle).sin_cos();
            for i in (k..N).step_by(width) {
                let (a, b) = x[i];
                let (c, d) = x[i + half];
                let (u, v) = (cos * c - sin * d, sin * c + cos * d);
                x[i] = (a + u, b + v);
                x[i + half] = (a - u, b - v);
            }
        }
        width *= 2;
    }
}

fn power((re, im): (f32, f32)) -> f32 {
    re * re + im * im
}

// Whisper uses 50 encoder positions per second of 16 kHz signed mono PCM.
// Round up, leaving at least one extra second. Never trim the input audio.
fn context(bytes: usize, minimum: usize) -> usize {
    (bytes.div_ceil(640) + 50)
        .next_multiple_of(32)
        .clamp(minimum, 1500)
}

pub(super) fn prepare(pcm: &[u8]) -> (Cow<'_, [u8]>, usize) {
    let fast = context(pcm.len(), 384);
    if pcm.len() < 16000 || !pcm.len().is_multiple_of(2) {
        return (Cow::Borrowed(pcm), fast);
    }
    // A half-frame of padding on both ends preserves the first and last samples.
    let mut samples = vec![0.0; HOP];
    samples.extend(
        pcm.as_chunks::<2>()
            .0
            .iter()
            .map(|b| i16::from_le_bytes(*b) as f32),
    );
    let count = pcm.len() / 2;
    let mut levels: Vec<_> = (HOP..=samples.len() - N)
        .step_by(HOP)
        .map(|i| (i, samples[i..i + N].iter().map(|s| s * s).sum::<f32>()))
        .collect();
    levels.sort_unstable_by(|a, b| a.1.total_cmp(&b.1));
    let quiet = levels.len() / 6;
    let floor = levels[quiet].1;
    let speech = levels[levels.len() * 9 / 10].1;
    // Preserve clean signals and sustained voices without a reliable noise floor.
    if floor < N as f32 * 64.0 || floor < speech * 0.016 {
        return (Cow::Borrowed(pcm), fast);
    }
    if floor > speech * 0.40 {
        // A sustained sound is not necessarily noise.
        return (Cow::Borrowed(pcm), 1500);
    }
    samples.resize(count.next_multiple_of(HOP) + N, 0.0);
    let window: [f32; N] = std::array::from_fn(|i| ((i as f32 + 0.5) * PI / N as f32).sin());
    let spectrum = |offset: usize| {
        let mut band: Spectrum = std::array::from_fn(|i| (window[i] * samples[offset + i], 0.0));
        transform(&mut band, false);
        band
    };
    // Estimate stationary noise from the quietest sixth of the recording.
    let mut noise = [0.0; HOP + 1];
    for &(offset, _) in &levels[..quiet] {
        let band = spectrum(offset);
        for k in 0..=HOP {
            noise[k] += power(band[k]) / quiet as f32;
        }
    }
    let mut output = vec![0.0; samples.len()];
    let mut gain = [0.0; HOP + 1];
    for offset in (0..=samples.len() - N).step_by(HOP) {
        let mut band = spectrum(offset);
        for (k, value) in gain.iter_mut().enumerate() {
            let bins = k.saturating_sub(1)..=(k + 1).min(HOP);
            let signal: f32 = bins.clone().map(|j| power(band[j])).sum();
            let background: f32 = bins.map(|j| noise[j]).sum();
            // Smooth attenuation between frames and retain quiet consonants.
            let ratio = signal / background.max(1.0);
            *value = (ratio / (ratio + 2.5)).powi(2).max(0.10).max(*value * 0.60);
        }
        for (k, (re, im)) in band.iter_mut().enumerate() {
            let factor = gain[k.min(N - k)];
            *re *= factor;
            *im *= factor;
        }
        transform(&mut band, true);
        for i in 0..N {
            output[offset + i] += band[i].0 * window[i] / N as f32;
        }
    }
    (
        Cow::Owned(
            output[HOP..HOP + count]
                .iter()
                .flat_map(|x| (x.round() as i16).to_le_bytes())
                .collect(),
        ),
        context(pcm.len(), 1024),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaves_clean_short_and_steady_blocks_alone() {
        let clean = include_bytes!("../../../../tests/fixtures/whisper-pt.pcm");
        for block in [&clean[..], &clean[..6000], &[0; 32000], &[48; 32000]] {
            assert!(matches!(prepare(block).0, Cow::Borrowed(_)));
        }
    }

    #[test]
    fn reduces_stationary_noise_without_moving_speech_or_cutting_edges() {
        let clean = include_bytes!("../../../../tests/fixtures/whisper-pt.pcm");
        let mut state = 321_u32;
        let noisy: Vec<_> = clean
            .as_chunks::<2>()
            .0
            .iter()
            .flat_map(|pair| {
                state = state.wrapping_mul(1664525).wrapping_add(1013904223);
                let noise = ((state >> 16) as i16) / 18;
                i16::from_le_bytes(*pair)
                    .saturating_add(noise)
                    .to_le_bytes()
            })
            .collect();
        let (result, width) = prepare(&noisy);
        assert!(width > prepare(clean).1);
        assert_eq!(result.len(), clean.len());
        let squared_error = |signal: &[u8]| {
            let decode = |x: &[u8; 2]| i16::from_le_bytes(*x) as i64;
            clean
                .as_chunks::<2>()
                .0
                .iter()
                .zip(signal.as_chunks::<2>().0.iter())
                .map(|(a, b)| (decode(a) - decode(b)).pow(2))
                .sum::<i64>()
        };
        assert!(squared_error(&result) * 2 < squared_error(&noisy));
    }

    #[test]
    fn context_covers_every_supported_block_including_the_tail() {
        for bytes in (2..=640_000).step_by(2) {
            let width = context(bytes, 384);
            assert!(width * 640 >= bytes + 32000);
            assert!((384..=1500).contains(&width));
        }
    }

    #[test]
    fn fft_round_trip() {
        let mut x: Spectrum = std::array::from_fn(|k| ((k as f32 * 0.123).sin(), 0.0));
        let original = x;
        transform(&mut x, false);
        transform(&mut x, true);
        for (a, b) in x.iter().zip(original) {
            assert!((a.0 / N as f32 - b.0).abs() < 1e-5);
            assert!((a.1 / N as f32).abs() < 1e-5);
        }
    }
}
