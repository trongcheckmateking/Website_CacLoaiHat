# Hạt Mộc — bản thử cửa hàng hạt

Mở trên điện thoại để thử chọn loại hạt, trọng lượng, số túi, mua ngay hoặc thêm nhiều loại vào giỏ. Trong mục **Quản lý thử**, chủ có thể đăng ảnh, mô tả, giá và số túi cho từng trọng lượng, ẩn sản phẩm và xác nhận đơn mẫu.

## Chạy thử

Từ gốc repo, chạy `python3 -m http.server 8000 --directory frontend`, rồi mở `http://localhost:8000`. Frontend gồm HTML, CSS và JavaScript dạng module, chạy trực tiếp mà không cần cài gói. Để đóng gói bản tĩnh, chạy `node build.mjs`.

## Tự kiểm tra

1. Mở Mắc ca nguyên vỏ. Chọn túi 500 g, thêm 2 túi vào giỏ. Với dữ liệu ban đầu, tiền hàng là 300.000 đồng.
2. Thêm một túi 250 g của cùng sản phẩm. Giỏ hiển thị hai dòng và tiền hàng là 380.000 đồng.
3. Bấm **Đặt đơn thử**, ghi lại mã đơn và mở **Xem đơn phía chủ**. Khi trở lại sản phẩm, số túi còn lại lần lượt là 6 và 17.
4. Trong **Quản lý thử**, thêm sản phẩm, ảnh và hai quy cách. Mở lại cửa hàng để xem. Đặt tồn một quy cách về 0 rồi kiểm tra chỉ quy cách đó ngừng bán.

## Phạm vi bản thử

Tên, bao bì và giá là minh họa. Danh mục, giỏ và đơn được lưu trong localStorage của trình duyệt đang dùng. Xóa dữ liệu trang sẽ đưa bản thử về trạng thái ban đầu. Trang quản lý mở để người thử đóng cả hai vai. Chỉ dùng tên người nhận giả khi thử.

Mốc bán thật cần API và cơ sở dữ liệu dùng chung, đăng nhập dành cho một chủ, nơi lưu ảnh và quy tắc giao hàng. Việc đặt đơn và trừ tồn phải nằm trong cùng giao dịch, có kiểm tra lại giá và bảo vệ khi gửi lại yêu cầu.

## Bản đồ mã nguồn

- `frontend/features/catalog.js` chứa dữ liệu mẫu, định dạng giá và hình gói hạt minh họa.
- `frontend/features/state.js` kiểm tra giỏ theo cặp sản phẩm + trọng lượng, lưu đơn và trừ tồn thử.
- `frontend/features/owner.js` chứa form quản lý sản phẩm, xử lý ảnh và giao diện danh sách đơn.
- `frontend/app.js` điều phối danh mục, giỏ, đặt đơn và màn hình quản lý.
- `frontend/style.css` điều khiển giao diện và bố cục điện thoại.

