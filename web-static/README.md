# Static Cursor Library

Đây là home page tĩnh, không cần Nuxt, server API hay database. Trang đọc dữ liệu từ [data/cursors.json](./data/cursors.json), hiển thị dạng table và giao tiếp trực tiếp với extension Chrome bằng `chrome.runtime.sendMessage`.

## Chạy local

Không mở trực tiếp bằng `file://` vì trình duyệt sẽ chặn `fetch` tới JSON. Chạy một static server trong thư mục này:

```bash
python3 -m http.server 8765
```

Sau đó mở `http://localhost:8765`. Extension phải được load ở chế độ Developer và manifest của extension phải cho phép `localhost`.

## Dữ liệu mỗi cursor

Mỗi item trong `data/cursors.json` gửi category và pack theo cấu trúc extension gốc:

```json
{
  "id": "pack-id",
  "name": "Pack name",
  "slug": "pack-slug",
  "category": { "id": "category-id", "name": "Category", "slug": "category-slug" },
  "pack": {
    "id": "pack-id",
    "name": "Pack name",
    "image": "https://.../pack.png"
  },
  "cursor": {
    "id": "cursor-id",
    "name": "Cursor",
    "path": "https://.../cursor.png",
    "width": 32,
    "height": 32,
    "offsetX": 0,
    "offsetY": 0
  },
  "pointer": {
    "id": "pointer-id",
    "name": "Pointer",
    "path": "https://.../pointer.png",
    "width": 32,
    "height": 32,
    "offsetX": 0,
    "offsetY": 0
  }
}
```

Trang kiểm tra `get_config` trước khi render. Nếu pack đã nằm trong `collection[category.slug].items`, nút sẽ chuyển thành `Added` và không gửi lại. Khi thêm pack, ba ảnh được tải về thành data URL rồi gửi bằng action `install_collection`, tương thích với logic extension gốc.

## Trạng thái dữ liệu hiện tại

`source-web-static/home.html` chỉ có thông tin card/thumbnail. Vì vậy các record chưa có URL cursor và pointer sẽ hiển thị `Needs cursor + pointer` và bị khóa nút Add. Khi bổ sung đủ hai URL cùng metadata vào JSON, chúng sẽ tự chuyển thành `Ready` mà không cần sửa JavaScript.
