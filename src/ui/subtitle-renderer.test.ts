import { describe, expect, it } from 'vitest';
import { mergeThaiCompounds, segmentThaiTokens } from './subtitle-renderer.js';

describe('Thai subtitle compound-word merging', () => {
  it('keeps target Thai compound words intact after Intl.Segmenter word splitting', () => {
    const cases: Array<{ text: string; compound: string }> = [
      { text: 'เมย์ยังติดฝนอยู่สนามบินเชียงใหม่...', compound: 'สนามบิน' },
      { text: 'ลืมคีย์การ์ดข้างนอกฝนตกแรง', compound: 'คีย์การ์ด' },
      { text: 'กล้องหน้าห้องแจ้งเตือนว่ามีคนมายืน', compound: 'แจ้งเตือน' },
      { text: 'เสียงหัวเราะเบาๆ ก็ดังขึ้นจากข้างเตียง', compound: 'ข้างเตียง' },
      { text: 'ไปสนามบินเชียงใหม่ตั้งแต่เช้า', compound: 'เชียงใหม่' },
      { text: 'ทำไมตึกร้างใจกลางกรุงเทพแห่งนี้', compound: 'กรุงเทพ' },
      { text: 'เปิดประตูห้องน้ำไม่ได้เลย', compound: 'ห้องน้ำ' },
      { text: 'มีคนมายืนนิ่งอยู่หน้าประตูแล้ว', compound: 'หน้าประตู' },
      { text: 'กล้องหน้าห้องแจ้งเตือนทันที', compound: 'หน้าห้อง' },
      { text: 'เสียงเหมือนเมย์มาก แต่โดนข้อความใหม่ในมือถือ', compound: 'เหมือน' },
      { text: 'ข้อความใหม่ในมือถือพอดี', compound: 'มือถือ' },
      { text: 'ทั้งที่เมย์บอกจะกลับพรุ่งนี้', compound: 'พรุ่งนี้' },
      { text: 'เที่ยงคืนสี่สิบสอง... ข้างนอกฝนตกแรง', compound: 'เที่ยงคืน' },
      { text: 'ข้างนอกฝนตกแรงมากเลยนะ', compound: 'ข้างนอก' },
      { text: 'แล้วเสียงหัวเราะเบาๆ ก็ดังขึ้น', compound: 'หัวเราะ' },
    ];

    for (const c of cases) {
      const tokens = segmentThaiTokens(c.text);
      expect(tokens, `Expected "${c.compound}" to remain unbroken in ${JSON.stringify(tokens)}`).toContain(c.compound);
    }
  });

  it('prefers the longest matching compound token span', () => {
    expect(mergeThaiCompounds(['อยู่', 'กรุง', 'เทพ', 'มหานคร', 'แล้ว'])).toEqual([
      'อยู่',
      'กรุงเทพมหานคร',
      'แล้ว',
    ]);
    expect(mergeThaiCompounds(['ที่', 'สนาม', 'บิน', 'เชียง', 'ใหม่'])).toEqual([
      'ที่',
      'สนามบิน',
      'เชียงใหม่',
    ]);
  });

  it('handles empty and plain ASCII strings cleanly without dropping text', () => {
    expect(mergeThaiCompounds([])).toEqual([]);
    expect(segmentThaiTokens('Hello world')).toEqual(['Hello', ' ', 'world']);
    expect(segmentThaiTokens('')).toEqual([]);
  });
});
