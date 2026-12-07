# Custom Cursor — Product & Development Specification

## 1. Mục tiêu

Phát triển tiếp hai phần hiện có:

- `web-static`: thư viện cursor trên web, cho phép người dùng tạo cursor pack từ ảnh của họ, remove background, xem trước và export.
- `new-extension`: Chrome Manifest V3 extension, cho phép import pack đã export, chọn pack và cấu hình size/effect click/trail từ popup.

Luồng sản phẩm chính:

```text
Upload ảnh → Remove background → Chọn cursor/pointer + hotspot → Preview
→ Export pack → Extension: Upload my collection → Chọn pack → Apply
```

## 2. Kiểm tra hiện trạng

### 2.1. `web-static/`

| Hạng mục | Trạng thái | Mô tả |
|---|---|---|
| Đọc dữ liệu cursor từ JSON | Đã làm | Fetch `data/cursors.json` khi khởi động. |
| Hiển thị danh sách pack | Đã làm | Bảng gồm pack, category, cursor, pointer, status. |
| Search và lọc category | Đã làm | Có search, select category và lọc `Ready to add only`. |
| Kiểm tra extension | Đã làm | Gọi `get_config` qua `chrome.runtime.sendMessage`. |
| Add pack vào extension | Đã làm một phần | Hiện tải ảnh thành data URL rồi gửi `install_collection`; cần refactor để pack mới dùng URL ảnh trên web. |
| Tránh add trùng | Đã làm | Nút chuyển thành `Added` dựa trên collection trong storage. |
| Upload ảnh local | Chưa làm | Chưa có file input hoặc drag-and-drop. |
| Remove background | Chưa làm | Chưa có xử lý local hay API/server. |
| Tạo cursor/pointer từ ảnh | Chưa làm | Chưa có crop, resize, hotspot hoặc phân vai cursor/pointer. |
| Preview pack mới | Chưa làm | Chưa có canvas preview trạng thái thường/pressed. |
| Export pack | Chưa làm | Chưa có JSON metadata chứa URL ảnh trên web và schema versioning. |
| Import từ file | Chưa làm | Hiện chỉ cài pack bằng kết nối trực tiếp với extension. |
| Persistence draft | Chưa làm | Refresh trang sẽ mất tiến trình tạo pack. |

Lưu ý: dữ liệu web hiện có nhiều record chỉ có thumbnail; record thiếu URL cursor/pointer bị khóa Add theo logic hiện tại.

### 2.2. `new-extension/`

| Hạng mục | Trạng thái | Mô tả |
|---|---|---|
| Manifest V3 + service worker | Đã làm | Có `background.js`, content script và permissions. |
| Pack dựng sẵn | Đã làm | Bundle trong `libs/collections.json` và `cursors/`. |
| Đồng bộ bundled collections | Đã làm | Có checksum/version và giữ pack user-installed. |
| Hiển thị collection/pack | Đã làm | Popup có search, nhóm collection và grid thumbnail. |
| Chọn/apply pack | Đã làm | Resize ảnh, lưu `selected`, broadcast tới các tab. |
| Cursor/pointer riêng | Đã làm | CSS phân biệt document và phần tử tương tác. |
| Pressed state | Đã làm | Dùng asset `pressed` với `:active`. |
| Size | Đã làm | Range 16–128px, lưu key `size`. |
| Click effect | Đã làm | Canvas particle: ripple, glow, pixels, stars, hearts, sparks, slash. |
| Trail | Đã làm | Có fade, neon, pixels, stars, flame, dashes. |
| Frame animation | Đã làm | Đổi frame theo timer khi tab visible. |
| Reduced motion | Đã làm | Tắt click/trail/frame animation, giữ pressed state. |
| Công tắc effect chung | Đã làm | `Effects & animation` lưu key `effects`. |
| Upload my collection | Chưa làm | Chưa có nút, file picker, parser hoặc validator. |
| Import JSON | Chưa làm | Chưa có format file metadata chứa URL ảnh web. |
| Settings icon | Chưa làm | Hiện có nút clear cursor, chưa có nút răng cưa. |
| Setting click effect riêng | Chưa làm | Effect hiện lấy cố định từ `pack.effect`. |
| Setting trail riêng | Chưa làm | Trail hiện lấy cố định từ `pack.effect`. |
| Favorites/rotation UI | Chưa làm đầy đủ | Service worker có storage/alarm logic, popup chưa có UI quản lý. |

### 2.3. Thành phần hỗ trợ đã có

- `generator/` đã tạo PNG 128×128, hotspot, pressed state, animation frame và `collections.json` cho pack dựng sẵn.
- `new-extension/libs/library.js` đã có logic resize ảnh và scale hotspot, có thể tái sử dụng cho pack user-imported.
- `new-extension/effects.js` đã có engine effect/trail; phần mới chủ yếu cần thêm override và UI.
- `source-web-static/` là HTML đã lưu từ nguồn tham khảo, không phải editor/upload workflow của dự án hiện tại.

## 3. Phạm vi MVP — Web Cursor Creator

Thêm khu vực `Create your cursor` vào `web-static`.

### 3.1. Upload

- Hỗ trợ file picker và drag-and-drop.
- MVP hỗ trợ PNG, JPEG, WebP; ưu tiên PNG có alpha.
- Giới hạn đề xuất: tối đa 10 MB/ảnh, tối đa 2 ảnh cho một pack.
- Hiển thị tên file, kích thước pixel, trạng thái xử lý và nút thay ảnh.

### 3.2. Remove background

- Có nút `Remove background` cho từng ảnh.
- Kết quả là PNG nền trong suốt, giữ tỉ lệ và alpha.
- Có trạng thái `idle`, `processing`, `success`, `error`, `unsupported`.
- Preview nền caro để phân biệt vùng trong suốt.
- Có nút `Use original` để quay lại ảnh gốc.

Tạo abstraction `backgroundRemovalProvider` để không khóa sản phẩm vào một vendor:

1. Ưu tiên xử lý local trong browser nếu model/runtime đáp ứng được bundle và hiệu năng.
2. Nếu dùng API, phải có backend riêng; không để secret trong static frontend.
3. Backend phải giới hạn MIME, size, timeout, rate limit và tự xóa file tạm.
4. Web phải xử lý lỗi mạng/provider/quota; người dùng vẫn có thể dùng ảnh gốc nếu xử lý thất bại.

### 3.3. Tạo pack và preview

Người dùng nhập:

- Tên pack bắt buộc.
- Cursor image bắt buộc.
- Pointer image tùy chọn; nếu bỏ trống, dùng cursor image làm pointer.
- Hotspot X/Y cho cursor và pointer.
- Canvas đầu ra mặc định 128×128, giới hạn 32–256.
- MVP dùng cùng ảnh đã scale cho pressed; upload pressed riêng để phase sau.

Preview live phải có cursor thường, pointer thường, pressed preview, nền sáng/tối, hotspot marker và vùng nội dung giả lập.

## 4. Web Export

Nút chính: `Export collection`.

MVP hỗ trợ:

- Download JSON metadata chứa URL ảnh trên web; không inline ảnh thành base64/data URL.
- Ảnh upload phải được đưa lên object storage/CDN trước khi export để có URL HTTPS ổn định.
- Thumbnail và cursor/pointer đều được tham chiếu bằng URL công khai.
- Tên file an toàn theo slug, ví dụ `my-cursor-pack.json`.
- Thông báo export thành công và hướng dẫn import vào extension.

MVP chỉ cần JSON metadata. ZIP chứa asset local không thuộc luồng chính vì yêu cầu sản phẩm là extension đọc ảnh từ web.

## 5. Contract pack web ↔ extension

```json
{
  "format": "custom-cursor-pack",
  "version": 1,
  "collection": {
    "id": "user-my-pack",
    "name": "My Pack",
    "slug": "my-pack",
    "image": "https://cdn.example.com/cursors/my-pack/pack.png",
    "items": [
      {
        "id": "user-my-pack-default",
        "name": "My Pack",
        "bundled": false,
        "source": "user",
        "cursor": {
          "path": "https://cdn.example.com/cursors/my-pack/cursor.png",
          "width": 128,
          "height": 128,
          "offsetX": 18,
          "offsetY": 16,
          "pressed": "https://cdn.example.com/cursors/my-pack/cursor-pressed.png"
        },
        "pointer": {
          "path": "https://cdn.example.com/cursors/my-pack/pointer.png",
          "width": 128,
          "height": 128,
          "offsetX": 48,
          "offsetY": 42,
          "pressed": "https://cdn.example.com/cursors/my-pack/pointer-pressed.png"
        },
        "effect": {
          "click": "ripple",
          "trail": "fade",
          "colors": ["#3b82f6"]
        }
      }
    ]
  }
}
```

Quy tắc:

- `format`, `version`, `collection.slug`, `items`, `cursor.path` và `pointer.path` là bắt buộc.
- Slug chỉ chứa `a-z`, `0-9` và `-`.
- Import file chỉ chấp nhận URL HTTPS hợp lệ tới ảnh trên web; không chấp nhận data URL/base64, `file://` hoặc path local.
- Extension phải fetch/kiểm tra URL theo allowlist host, hoặc dùng URL trực tiếp khi áp dụng cursor nếu host đáp ứng CORS.
- Hotspot phải nằm trong canvas; extension scale hotspot theo size hiện tại.
- Effect/trail chỉ nhận allowlist đã có trong `effects.js`; giá trị lạ dùng default hoặc tắt.
- `trail.type` hỗ trợ `particle` và `svg`. `particle` là trail hiện tại; `svg` dùng asset SVG từ URL web/CDN.
- SVG trail chỉ được tải từ HTTPS host trong allowlist, phải được sanitize và không được chứa script, event handler, external reference hoặc JavaScript URL.
- Có giới hạn số item và tổng dung lượng trước khi ghi storage.

Implementation note: `web-static/app.js` hiện có `toDataUrl()` và `preparePack()`; luồng mới phải bỏ việc chuyển asset sang data URL. `new-extension/libs/library.js` cũng cần tách resize/cache khỏi contract pack: dữ liệu pack giữ URL web, còn kích thước/hotspot được lưu riêng trong runtime settings hoặc dùng trực tiếp URL ảnh đã chuẩn hóa trên CDN.

## 6. Extension — Upload my collection

### 6.1. UI và flow

Popup thêm nút `Upload my collection` có icon upload, icon răng cưa `Settings`, status import và nhóm `My collections`.

File picker nhận `.json`:

1. Đọc file.
2. Parse và validate schema.
3. Sanitize metadata, effect names và asset URLs.
4. Kiểm tra URL ảnh có thể fetch được, đúng MIME và không vượt giới hạn.
5. Lưu collection với `bundled: false`, `source: user`.
6. Chọn pack đầu tiên nếu chưa có pack active.
7. Gửi `changeCursorPack` tới các tab.

Nếu slug đã tồn tại, phải hỏi `Replace`, `Keep both` hoặc `Cancel`, không ghi đè âm thầm.

### 6.2. Storage

Giữ tương thích với storage hiện tại:

```text
collection      tất cả bundled + user collections
selected        pack active, giữ URL ảnh web và metadata hotspot đã scale
size            size hiện tại
effects         master switch tương thích hiện tại
settings        override effect/trail mới
```

Không sửa `libs/collections.json` khi import. `syncBundledCollections()` tiếp tục giữ collection có `bundled: false` qua lần update extension.

## 7. Extension — Settings

Click icon răng cưa mở panel trong popup hoặc view mở rộng. MVP có:

- `Cursor size`: 16–128px, tái sử dụng range hiện tại.
- `Click effect`: `Pack default`, `Off` và các click effect allowlist.
- `Trail`: `Pack default`, `Off` và các trail allowlist.
- `Effect intensity`: 0–200%, mặc định 100%.
- `Trail density`: Low / Medium / High, mặc định Medium.
- `Reset settings`.

Quy tắc áp dụng:

- Override chỉ áp dụng runtime cho pack active, không sửa pack gốc.
- `Pack default` lấy `pack.effect`.
- `Off` tắt click hoặc trail tương ứng.
- `Effects & animation` hiện tại vẫn là master switch.
- `prefers-reduced-motion` có ưu tiên cao hơn setting người dùng.
- Đổi setting phải cập nhật tab đang mở không cần reload.

Runtime config đề xuất:

```js
{
  enabled: true,
  click: "stars",
  trail: {
    "type": "particle",
    "name": "neon"
  },
  intensity: 1,
  density: "medium"
}
```

### 7.1. SVG trail

SVG trail dùng một asset từ web và được render qua canvas hoặc một lớp renderer dùng chung, không tạo một DOM node mới cho mỗi particle.

```json
{
  "trail": {
    "type": "svg",
    "assetUrl": "https://cdn.example.com/trails/star.svg",
    "size": 18,
    "opacity": 0.8,
    "fadeDuration": 500,
    "rotation": "follow-movement",
    "density": "medium"
  }
}
```

Quy tắc SVG trail:

- `assetUrl` bắt buộc là URL HTTPS trên CDN/host được cho phép.
- SVG phải được kiểm tra MIME, kích thước file và viewBox trước khi dùng.
- Không cho phép `<script>`, event handler như `onload`, external stylesheet, external image, `javascript:` hoặc resource reference ngoài host allowlist.
- Có fallback về `particle` hoặc tắt trail nếu SVG không tải được.
- SVG trail vẫn phải tôn trọng master switch `Effects & animation` và `prefers-reduced-motion`.
- Có giới hạn số instance, density, kích thước và thời gian fade để tránh ảnh hưởng hiệu năng.

## 8. Validation, security và privacy

- Chỉ nhận URL HTTPS thuộc host/CDN được cho phép; response phải có MIME `image/png`, `image/jpeg` hoặc `image/webp`.
- Không chuyển ảnh sang base64/data URL trong export hoặc storage collection.
- Từ chối ảnh hỏng, zero-size, canvas quá lớn hoặc vượt quota.
- Strip metadata không cần thiết khi export PNG.
- Không thực thi JavaScript, HTML hoặc SVG active content từ file import.
- Không cho `javascript:`, `data:`, `file:` hoặc URL remote ngoài allowlist trong asset path.
- Validate toàn bộ rồi mới ghi storage (atomic import), không lưu dở dang.
- Với API remove background: không log ảnh, xóa file tạm theo TTL, có privacy notice và retry giới hạn.
- Người dùng phải sở hữu hoặc có quyền dùng ảnh; website không tự cấp quyền cho artwork bên thứ ba.

## 9. Definition of Done

### Web

- Upload được ảnh bằng picker và drag-and-drop.
- Remove background thành công hiển thị PNG alpha trên nền caro; lỗi có fallback ảnh gốc.
- Có preview cursor/pointer và hotspot trước export.
- Export JSON metadata chứa URL ảnh web và import được bằng extension.
- Reload trang không mất draft, tối thiểu bằng localStorage/IndexedDB.
- Không có secret provider trong frontend.

### Extension

- `Upload my collection` import được JSON metadata hợp lệ và kiểm tra được toàn bộ URL ảnh.
- Pack user xuất hiện trong `My collections`, apply và resize được.
- File sai schema, quá lớn, path nguy hiểm hoặc effect lạ bị từ chối có thông báo.
- Gear icon mở settings; click effect và trail override độc lập.
- Settings được lưu qua các lần mở popup và không làm mất collections.
- Existing pressed state, animation, effects và reduced-motion không regression.

## 10. Kế hoạch triển khai

### Phase 1 — Contract và nền tảng

- Chốt schema/version và validator dùng chung.
- Chọn provider remove background.
- Tách parse/validate/normalize pack khỏi UI.
- Thêm test asset URL, hotspot, slug, quota, CORS và schema migration.

### Phase 2 — Web creator/export

- Upload, preview, draft.
- Remove background provider + fallback; upload kết quả lên object storage/CDN để lấy URL.
- Tạo cursor/pointer, hotspot, thumbnail.
- Export JSON metadata sau khi URL ảnh đã được tạo.

### Phase 3 — Extension import

- File picker và import JSON.
- Asset URL validation và fetch/CORS handling.
- My collections, replace/duplicate flow, quota handling.

### Phase 4 — Settings

- Gear icon và settings panel.
- Runtime override click/trail particle hoặc SVG/intensity/density.
- Persist settings và cập nhật tab tức thời.

### Phase 5 — QA và phát hành

- Mở rộng `generator/test/extension.e2e.js` cho import/settings.
- Test tabs, iframes, reduced motion, fullscreen và modal.
- Kiểm tra quota storage với pack lớn.
- Kiểm tra privacy, CORS, provider timeout và retry.
- Cập nhật README và hướng dẫn người dùng.

## 11. Các quyết định cần chốt trước khi code

1. Remove background local hoàn toàn hay dùng API? Khuyến nghị local-first, API là fallback.
2. Export JSON hay ZIP? Khuyến nghị JSON metadata; ZIP asset local không thuộc MVP.
3. Pointer có bắt buộc khác cursor không? Khuyến nghị không; thiếu pointer thì duplicate cursor.
4. Có upload pressed riêng ngay MVP không? Khuyến nghị chưa; thêm ở phase sau.
5. Settings global hay theo từng pack? Khuyến nghị global override với `Pack default`.
6. Có cần sync pack giữa nhiều máy không? Chưa thuộc MVP; cần account/backend riêng.
