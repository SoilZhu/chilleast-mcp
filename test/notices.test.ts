import { describe, expect, it } from 'vitest';
import { normalizeNotice } from '../src/tools/notices';

describe('通知字段归一', () => {
  it('count_all/count_read 是接收与已读人数，不再冒充"我的未读数"', () => {
    const normalized = normalizeNotice({
      uuid: 'u1',
      content: '标题\n正文',
      createrName: '智慧湘农通知',
      insertTime: 1758000000000,
      isread: 0,
      count_all: 34136,
      count_read: 120,
    });
    expect(normalized['unreadCount']).toBeUndefined();
    expect(normalized['recipientCount']).toBe(34136);
    expect(normalized['readCount']).toBe(120);
    expect(normalized['isRead']).toBe(false);
    expect(normalized['title']).toBe('标题');
  });

  it('字段缺失时不臆造 0', () => {
    const normalized = normalizeNotice({ uuid: 'u2', content: 'x', isread: 1 });
    expect(normalized['recipientCount']).toBeUndefined();
    expect(normalized['readCount']).toBeUndefined();
    expect(normalized['isRead']).toBe(true);
  });

  it('count 为字符串数字时也能认', () => {
    const normalized = normalizeNotice({ uuid: 'u3', count_all: '50', count_read: '10' });
    expect(normalized['recipientCount']).toBe(50);
    expect(normalized['readCount']).toBe(10);
  });
});
