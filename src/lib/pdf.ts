export function parsePageRanges(input: string, totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new Error("PDF 页数无效。");
  }
  const normalized = input.trim().replace(/[，、]/g, ",");
  if (!normalized) throw new Error("请输入页码，例如 1-3, 5。");

  const pages = new Set<number>();
  for (const rawPart of normalized.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    const single = part.match(/^\d+$/);

    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start > end) throw new Error(`页码范围“${part}”的起始页不能大于结束页。`);
      if (start < 1 || end > totalPages) throw new Error(`页码“${part}”超出 1-${totalPages}。`);
      for (let page = start; page <= end; page += 1) pages.add(page - 1);
    } else if (single) {
      const page = Number(part);
      if (page < 1 || page > totalPages) throw new Error(`页码“${part}”超出 1-${totalPages}。`);
      pages.add(page - 1);
    } else {
      throw new Error(`无法识别页码“${part}”。请使用 1-3, 5 这样的格式。`);
    }
  }

  if (pages.size === 0) throw new Error("没有可提取的页码。");
  return [...pages].sort((a, b) => a - b);
}

export function allPageIndexes(totalPages: number): number[] {
  return Array.from({ length: totalPages }, (_, index) => index);
}

export function describePageSelection(pages: number[]): string {
  if (pages.length === 1) return `第 ${pages[0] + 1} 页`;
  return `${pages.length} 页`;
}
