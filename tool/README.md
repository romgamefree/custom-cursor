# Cursor data scraper

Tool này lấy danh sách pack từ `source-web-static/home.html`, sau đó đọc detail page để lấy dữ liệu extension cần:

- pack id, name, image
- category id, name, slug
- cursor id, path, size, offsets
- pointer id, path, size, offsets
- detail URL và description

## Cài đặt và chạy

```bash
cd /Users/anhtu/Desktop/custom-cursor/tool
npm install
npm run build
node dist/index.js
```

Nếu Node bị Cloudflare challenge, dùng Chrome thật:

```bash
npm run build
node dist/index.js --browser
```

Chrome sẽ mở cửa sổ riêng. Nếu Cloudflare yêu cầu xác nhận, hoàn tất trong cửa sổ đó rồi chạy lại lệnh. Có thể chỉ định đường dẫn Chrome bằng `--chrome-path`.

Mặc định tool fetch trực tiếp trang Editors’ Picks Spider-Verse và các detail page tương ứng, sau đó ghi ra [web-static/data/cursors.json](../web-static/data/cursors.json). Tool không dùng HTML local mặc định.

Nếu detail chưa được lưu local, tool sẽ fetch URL detail từ website:

```bash
node dist/index.js --home https://custom-cursor.com/en/editors-picks/spider-verse-special --output ../web-static/data/cursors.json
```

Một số option hữu ích:

```bash
node dist/index.js --limit 100 --concurrency 6
node dist/index.js --home https://custom-cursor.com/en/editors-picks/spider-verse-special --limit 100
node dist/index.js --home ./export/home.html --detail-dir ./export/details --use-local-details
```

Tool không ghi đè dữ liệu thủ công ngoài các item được trích xuất từ source. Nếu website thay đổi HTML, cần cập nhật parser trong [src/index.ts](./src/index.ts).
