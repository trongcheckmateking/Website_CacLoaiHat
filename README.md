# Hạt Mộc

Website bán hạt cho một chủ cửa hàng. Khách chọn sản phẩm, quy cách và số túi, theo dõi giá và số lượng còn lại, mua ngay hoặc đặt nhiều loại qua giỏ hàng. Chủ quản lý sản phẩm, ảnh, giá, tồn theo trọng lượng và các đơn COD.

## Bắt đầu với một sản phẩm thật

1. Chủ mở **Chủ cửa hàng**, chọn **Thêm sản phẩm**, hoặc điền từ mẫu mắc ca khi danh mục đang trống.
2. Nhập tên, loại hạt, mô tả, ảnh và từng quy cách (trọng lượng, giá bằng đồng Việt Nam, số túi). Đặt **Đang bán** rồi lưu.
3. Mở cửa hàng ở trình duyệt thứ hai. Chọn túi, nhập số lượng, thêm vào giỏ, nhập tên, số điện thoại, địa chỉ rồi đặt hàng.
4. Chủ mở **Đơn hàng**, gọi thống nhất phí giao, bấm **Xác nhận**, nhập phí (0 đồng nếu miễn phí). Khi giao cho đơn vị vận chuyển chọn **Giao cho vận chuyển**, sau khi giao xong chọn **Hoàn tất**. Hủy đơn mới sẽ hoàn lại số túi. Màn hình quản trị đang mở tự cập nhật sau 30 giây.

5. Khách mở **Tra đơn**, nhập mã 8 ký tự và số điện thoại lúc mua để xem tình trạng, từng túi, tiền hàng, phí giao và tổng COD. Đơn cũ chưa ghi phí hiển thị “Chưa ghi nhận”.

Khách có thể gõ tên có hoặc không dấu, chọn trọng lượng, lọc còn hàng và sắp xếp theo giá. Giá trên thẻ tương ứng với túi được mở khi bấm chọn. Phí giao được chủ báo qua điện thoại trước khi giao. Giá và đơn thử trên trình duyệt của phiên bản cũ không tự chuyển thành hàng thật hoặc đơn thật.

## Chạy trên máy phát triển

Cần Node.js 24. Từ thư mục gốc:

```sh
npm test
npm run dev
```

Mở `http://127.0.0.1:8000` để thử vai khách. Từ một terminal khác chạy `node backend/dev.mjs --owner` rồi mở `http://127.0.0.1:8001/#owner` để thử vai chủ. Hai cổng dùng chung SQLite và thư mục ảnh trong `.shop-data/`. Máy chủ thử chỉ lắng nghe loopback; không chuyển tiếp cổng quản trị. Chạy lại build và khởi động lại máy chủ sau khi sửa mã nguồn.

## Chạy trên Sites

Worker phục vụ frontend và API cùng nguồn. Hosting dùng D1 (`DB`) cho dữ liệu, R2 (`BUCKET`) cho ảnh và biến môi trường riêng `SHOP_OWNER_EMAIL` để đối chiếu với email do dịch vụ đăng nhập của Sites xác thực. Dùng `node build.mjs` để tạo `dist/server/index.js`, giữ cả thư mục `drizzle/` khi đóng gói migration. Các route sửa sản phẩm, tải ảnh và đọc đơn kiểm tra quyền phía server. Giữ Worker sau cổng đăng nhập Sites; không đưa bản Worker dùng các header danh tính này lên một endpoint cho phép khách tự cấp các header đó.

Mã nguồn và quyền xem website là hai thiết lập độc lập. Link Sites hiện dùng quyền riêng tư để chủ duyệt trước khi mở bán. Để bàn giao cho chủ khác, cập nhật quyền vào Site cho người đó và đổi `SHOP_OWNER_EMAIL` ở cấu hình môi trường. Chỉ định một email. Để khách bên ngoài mua, mở quyền xem của Site sau khi kiểm tra hàng thật và quy trình giao. Các API của chủ vẫn yêu cầu đúng tài khoản.

## Chỗ sửa thường dùng

| Mục đích | Vị trí |
| --- | --- |
| Định dạng giá, ảnh và mẫu điền nhanh | `frontend/features/catalog.js` |
| Trang cửa hàng, chọn túi, giỏ và biểu mẫu nhận hàng | `frontend/app.js` |
| Tìm hạt, so sánh giá cùng trọng lượng | `frontend/features/discovery.js` |
| Tra đơn và hiển thị phí giao | `backend/tracking.mjs`, `frontend/features/tracking.js` |
| Biểu mẫu quản lý, xử lý ảnh và xem đơn | `frontend/features/owner.js` |
| Giỏ riêng của khách và gọi API | `frontend/features/state.js` |
| Đọc danh mục và lưu giá, tồn từng quy cách | `backend/catalog.mjs` |
| Lập đơn, tính tiền, ghi nhận giá đã mua và hoàn tồn | `backend/orders.mjs` |
| Phân quyền, tuyến API và lưu ảnh | `backend/worker.mjs` |
| Bảng, ràng buộc và kiểm tra tồn khi đặt hàng | `drizzle/0000_shop.sql` |

Đơn và số túi được ghi trong cùng giao dịch. Khi giá hoặc tồn thay đổi, khách phải kiểm tra lại giỏ. Bấm gửi lại cùng yêu cầu sẽ trả về cùng đơn. Mỗi lần bán làm tăng phiên bản của sản phẩm để một màn hình sửa cũ không thể ghi đè tồn mới.

