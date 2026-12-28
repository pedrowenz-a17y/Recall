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

pub(super) fn filter(pcm: &[u8]) -> Cow<'_, [u8]> {
    if pcm.len() < 16000 || !pcm.len().is_multiple_of(2) {
        return Cow::Borrowed(pcm);
    }
    // A half-frame of padding on both ends preserves the first and last samples.
    let mut samples = vec![0.0; HOP];
    samples.extend(
        pcm.chunks_exact(2)
            .map(|b| i16::from_le_bytes([b[0], b[1]]) as f32),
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
    if floor < N as f32 * 64.0 || floor < speech * 0.016 || floor > speech * 0.40 {
        return Cow::Borrowed(pcm);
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
        for k in 0..=HOP {
            let bins = k.saturating_sub(1)..=(k + 1).min(HOP);
            let signal: f32 = bins.clone().map(|j| power(band[j])).sum();
            let background: f32 = bins.map(|j| noise[j]).sum();
            // A soft gain floor protects low-energy consonants. Release gradually.
            let weight = (1.0 - 1.55 * background / signal.max(1.0)).max(0.12);
            gain[k] = weight.max(gain[k] * 0.65);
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
    Cow::Owned(
        output[HOP..HOP + count]
            .iter()
            .flat_map(|x| (x.round() as i16).to_le_bytes())
            .collect(),
    )
}
