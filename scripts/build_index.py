#!/usr/bin/env python3
"""扫描 blogs/*.md，生成 blogs/index.json（供搜索、索引、统计使用）。
每篇博客都是独立文件；新增/修改/删除 md 后由 GitHub Actions 自动重跑。"""
import json, re, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
BLOG_DIR = ROOT / 'blogs'
OUT = BLOG_DIR / 'index.json'


def parse_frontmatter(raw: str):
    raw = raw.lstrip('\ufeff').replace('\r\n', '\n')
    meta, body = {}, raw
    if raw.startswith('---'):
        end = raw.find('\n---', 3)
        if end > -1:
            lines = raw[3:end].split('\n')
            body = re.sub(r'^\n+', '', raw[end + 4:])
            last = ''
            for line in lines:
                li = re.match(r'^\s*-\s+(.+)$', line)
                if li and last:
                    meta.setdefault(last, [])
                    if isinstance(meta[last], list):
                        meta[last].append(li.group(1).strip().strip('"\''))
                    continue
                m = re.match(r'^([A-Za-z_][\w-]*)\s*:\s*(.*)$', line)
                if not m:
                    continue
                last, v = m.group(1), m.group(2).strip().strip('"\'')
                if v.startswith('[') and v.endswith(']'):
                    meta[last] = [x.strip().strip('"\'') for x in v[1:-1].split(',') if x.strip()]
                elif v:
                    meta[last] = v
                else:
                    meta[last] = []
    return meta, body


def plain_of(body: str) -> str:
    s = re.sub(r'```[\s\S]*?```', ' ', body)
    s = re.sub(r'`[^`]*`', ' ', s)
    s = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', s)
    s = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', s)
    s = re.sub(r'<[^>]+>', ' ', s)
    s = re.sub(r'[#*_>|~$\\]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()[:6000]


def first_para(body: str) -> str:
    for chunk in re.split(r'\n\s*\n', body):
        c = chunk.strip()
        if c and not re.match(r'^(#|```|>|!\[|-{3,})', c):
            return re.sub(r'[*_`\[\]()#>-]', '', c).strip()[:110]
    return ''


def main():
    posts = []
    for f in sorted(BLOG_DIR.glob('*.md')):
        meta, body = parse_frontmatter(f.read_text(encoding='utf-8'))
        slug = f.stem
        tags = meta.get('tags', [])
        if isinstance(tags, str):
            tags = [t.strip() for t in re.split(r'[,，]', tags) if t.strip()]
        words = len(re.findall(r'[\u4e00-\u9fa5]|[A-Za-z0-9]+', body))
        posts.append({
            'slug': slug,
            'file': 'blogs/' + f.name,
            'title': meta.get('title') or slug,
            'date': str(meta.get('date', ''))[:10],
            'tags': tags,
            'excerpt': meta.get('excerpt') or meta.get('description') or first_para(body),
            'cover': meta.get('cover', ''),
            'words': words,
            'plain': plain_of(body),
        })
    posts.sort(key=lambda p: p['date'] or '', reverse=True)
    OUT.write_text(json.dumps({
        'generated': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'count': len(posts),
        'posts': posts,
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'index.json 已生成：{len(posts)} 篇文章')


if __name__ == '__main__':
    main()
