import { beforeEach, describe, expect, it } from 'vitest';
import {
  analyzeCompressibleFiles,
  getCompressionPresetOptions,
  getImageSpecForPreset,
  getVideoSpecForPreset,
  isCompressibleImage,
  isCompressibleVideo,
  readStoredCompressionPreset,
  writeStoredCompressionPreset,
} from './compressionPresets';

describe('compressionPresets', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('memetakan preset low/medium/high ke veryfast/fast/medium untuk konteks default dan wallpaper', () => {
    expect(getVideoSpecForPreset('low', 'default')).toMatchObject({
      targetHeight: 720,
      ffmpegPreset: 'veryfast',
    });
    expect(getVideoSpecForPreset('medium', 'default')).toMatchObject({
      targetHeight: 1080,
      ffmpegPreset: 'fast',
    });
    expect(getVideoSpecForPreset('high', 'default')).toMatchObject({
      targetHeight: 1440,
      ffmpegPreset: 'medium',
    });

    expect(getVideoSpecForPreset('low', 'wallpaper')).toMatchObject({
      targetHeight: 1080,
      ffmpegPreset: 'veryfast',
    });
    expect(getVideoSpecForPreset('medium', 'wallpaper')).toMatchObject({
      targetHeight: 1440,
      ffmpegPreset: 'fast',
    });
    expect(getVideoSpecForPreset('high', 'wallpaper')).toMatchObject({
      targetHeight: 2160,
      ffmpegPreset: 'medium',
    });
  });

  it('memetakan spec gambar WebP sesuai konteks default dan wallpaper', () => {
    expect(getImageSpecForPreset('low', 'default')).toEqual({
      maxDimension: 1280,
      quality: 0.75,
      mimeType: 'image/webp',
    });
    expect(getImageSpecForPreset('high', 'wallpaper')).toEqual({
      maxDimension: 3840,
      quality: 0.92,
      mimeType: 'image/webp',
    });
  });

  it('menyaring SVG, GIF animasi, ICNS, audio, dan PDF sebagai non-compressible', () => {
    const jpg = new File(['a'], 'foto.jpg', { type: 'image/jpeg' });
    const png = new File(['b'], 'desain.png', { type: 'image/png' });
    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    const gif = new File(['gif'], 'anim.gif', { type: 'image/gif' });
    const icns = new File(['icns'], 'app.icns', { type: 'image/icns' });
    const mp4 = new File(['vid'], 'demo.mp4', { type: 'video/mp4' });
    const mp3 = new File(['aud'], 'lagu.mp3', { type: 'audio/mpeg' });

    expect(isCompressibleImage(jpg)).toBe(true);
    expect(isCompressibleImage(png)).toBe(true);
    expect(isCompressibleImage(svg)).toBe(false);
    expect(isCompressibleImage(gif)).toBe(false);
    expect(isCompressibleImage(icns)).toBe(false);
    expect(isCompressibleVideo(mp4)).toBe(true);
    expect(isCompressibleVideo(mp3)).toBe(false);

    const summary = analyzeCompressibleFiles([jpg, svg, gif, mp4, mp3]);
    expect(summary.imageCount).toBe(1);
    expect(summary.videoCount).toBe(1);
    expect(summary.otherCount).toBe(3);
    expect(summary.hasCompressible).toBe(true);

    const onlyAudio = analyzeCompressibleFiles([mp3, svg, gif]);
    expect(onlyAudio.hasCompressible).toBe(false);

    // Regresi: file valid PNG tanpa ekstensi bernama "gif" tetap dianggap compressible
    const pngNamedGif = new File(['abc'], 'gif', { type: 'image/png' });
    expect(isCompressibleImage(pngNamedGif)).toBe(true);

    // Regresi: video .mov menandai hasUnsupportedOriginalVideo = true
    const mov = new File(['mov'], 'clip.mov', { type: 'video/quicktime' });
    expect(analyzeCompressibleFiles([mov]).hasUnsupportedOriginalVideo).toBe(true);

    // Regresi: HEIC menandai hasUnsupportedOriginalImage = true
    const heic = new File(['heic'], 'photo.heic', { type: 'image/heic' });
    expect(analyzeCompressibleFiles([heic]).hasUnsupportedOriginalImage).toBe(true);
  });

  it('menyimpan dan membaca preset terakhir per konteks di sessionStorage', () => {
    expect(readStoredCompressionPreset('default')).toBe('medium');
    writeStoredCompressionPreset('low', 'default');
    writeStoredCompressionPreset('high', 'wallpaper');

    expect(readStoredCompressionPreset('default')).toBe('low');
    expect(readStoredCompressionPreset('wallpaper')).toBe('high');
  });

  it('menyediakan 4 opsi preset termasuk original dengan ringkasan gambar dan video', () => {
    const opts = getCompressionPresetOptions('wallpaper');
    expect(opts.map((o) => o.id)).toEqual(['low', 'medium', 'high', 'original']);
    expect(opts[0].videoSummary).toContain('veryfast');
    expect(opts[1].videoSummary).toContain('fast');
    expect(opts[2].videoSummary).toContain('medium');
  });
});
