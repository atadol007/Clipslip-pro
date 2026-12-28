import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENGALI_GOLDEN_STRING,
  applyPartLabelToTitle,
  countGraphemes,
  formatHashtags,
  formatPartLabel,
  parseSubtitleText,
  parseTimeInput,
  sanitizeHashtag,
  serializeSrt,
  sliceCaptionsForClip,
  toDigits,
} from './formatters';

test('Bengali digits and part labels format cleanly', () => {
  assert.equal(toDigits(123, 'bengali'), '১২৩');
  assert.equal(formatPartLabel('পর্ব {n}/{N}', 3, 10, 'bengali'), 'পর্ব ৩/১০');
  assert.equal(
    applyPartLabelToTitle('মনোযোগ বাড়ানোর উপায়', 2, 5, {
      template: 'পর্ব {n}',
      position: 'prefix',
      separator: ' | ',
      digits: 'bengali',
    }),
    'পর্ব ২ | মনোযোগ বাড়ানোর উপায়'
  );
});

test('Grapheme counting counts Bengali conjuncts accurately', () => {
  assert.ok(countGraphemes('ক্ষমতা') < 'ক্ষমতা'.length);
  assert.ok(countGraphemes(BENGALI_GOLDEN_STRING) > 0);
});

test('Time input parsing accepts Latin, Bengali, and mm:ss', () => {
  assert.equal(parseTimeInput('90'), 90);
  assert.equal(parseTimeInput('01:30'), 90);
  assert.equal(parseTimeInput('০১:৩০'), 90);
  assert.equal(parseTimeInput('1:00:05'), 3605);
});

test('Hashtag formatter supports Unicode/Bengali, CamelCase, dedupe, and blocklist', () => {
  assert.equal(sanitizeHashtag('dhaka food tour', 'camel'), '#DhakaFoodTour');
  assert.equal(sanitizeHashtag('বাংলা পডকাস্ট!', 'camel'), '#বাংলাপডকাস্ট');
  const tags = formatHashtags(
    {
      series: ['#MySeries'],
      brand: ['#mybrand'],
      niche: ['#Dhaka Food', '#SPAM'],
      broad: ['#Reels', '#reels'],
      locale: ['#বাংলাদেশ'],
      partSpecific: ['#PartOne'],
    },
    {
      count: 6,
      caseStyle: 'camel',
      neverInclude: ['#spam'],
    }
  );
  assert.ok(tags.includes('#MySeries'));
  assert.ok(tags.includes('#DhakaFood'));
  assert.ok(tags.includes('#বাংলাদেশ'));
  assert.ok(!tags.some((t) => t.toLowerCase() === '#spam'));
  assert.equal(tags.filter((t) => t.toLowerCase() === '#reels').length, 1);
  assert.ok(tags.length <= 6);
});

test('SRT parser, slicer, and serializer re-base timestamps to 0:00', () => {
  const srt = `1\n00:00:05,000 --> 00:00:12,000\nFirst line\n\n2\n00:00:28,000 --> 00:00:35,000\nCrosses boundary`;
  const parsed = parseSubtitleText(srt);
  assert.equal(parsed.length, 2);
  const clip2 = sliceCaptionsForClip(parsed, 30, 60);
  assert.equal(clip2.length, 1);
  assert.equal(clip2[0].start, 0);
  assert.equal(clip2[0].end, 5);
  const out = serializeSrt(clip2);
  assert.ok(out.includes('00:00:00,000 --> 00:00:05,000'));
});
