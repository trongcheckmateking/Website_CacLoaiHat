# Hạt Mộc

Website bán hạt cho một chủ cửa hàng. Khách chọn sản phẩm, quy cách và số túi, theo dõi giá và số lượng còn lại, mua ngay hoặc đặt nhiều loại qua giỏ hàng. Chủ quản lý sản phẩm, ảnh, giá, tồn theo trọng lượng và các đơn COD.

## Bắt đầu với một sản phẩm thật

1. Chủ mở **Đăng nhập → Chủ cửa hàng**, vào **Quản lý cửa hàng**, chọn **Thêm sản phẩm**, hoặc điền từ mẫu mắc ca khi danh mục đang trống.
2. Nhập tên, loại hạt, mô tả, ảnh và từng quy cách (trọng lượng, giá bằng đồng Việt Nam, số túi). Mẫu mắc ca tạo sẵn dòng 250 g và 500 g, để trống giá và mặc định ẩn. Mở **Xem trước sản phẩm** để đối chiếu ảnh, giá và tồn khi đang nhập. Chọn **Đang bán → Lưu sản phẩm** khi muốn mở bán.
3. Mở cửa hàng ở trình duyệt thứ hai. Chọn túi, nhập số lượng, thêm vào giỏ, đăng nhập tài khoản khách, nhập tên, số điện thoại, địa chỉ rồi đặt hàng.
4. Chủ mở **Đơn hàng**, gọi thống nhất phí giao, bấm **Xác nhận**, nhập phí (0 đồng nếu miễn phí). Khi giao cho đơn vị vận chuyển chọn **Giao cho vận chuyển**, sau khi giao xong chọn **Hoàn tất**. Hủy đơn mới sẽ hoàn lại số túi. Màn hình quản trị đang mở tự cập nhật sau 30 giây.

5. Sau khi đăng nhập đúng tài khoản đã đặt, khách mở **Tra đơn**, nhập mã 8 ký tự và số điện thoại lúc mua để xem tình trạng, từng túi, tiền hàng, phí giao và tổng COD. Đơn cũ chưa ghi phí hiển thị “Chưa ghi nhận”.

Khách có thể gõ tên có hoặc không dấu, chọn trọng lượng, lọc còn hàng và sắp xếp theo giá. Giá trên thẻ tương ứng với túi được mở khi bấm chọn. Phí giao được chủ báo qua điện thoại trước khi giao. Giá và đơn thử trên trình duyệt của phiên bản cũ không tự chuyển thành hàng thật hoặc đơn thật.

Trang **Tổng quan** giới thiệu tối đa ba sản phẩm và thông tin giao hàng. **Sản phẩm** mở danh mục đầy đủ. Trên điện thoại, nút menu bên trái mở thanh điều hướng. **Cài đặt** lưu tiếng Việt hoặc tiếng Anh và giao diện sáng hoặc tối trên trình duyệt. Nội dung sản phẩm hiển thị như chủ đã nhập.

## Chạy trên máy phát triển

Cần Node.js 24. Từ thư mục gốc:

```sh
npm test
npm run dev
```

Mở `http://127.0.0.1:8000` để thử vai khách. Từ một terminal khác chạy `node backend/dev.mjs --owner` rồi mở `http://127.0.0.1:8001/#owner` để thử vai chủ. Hai cổng dùng chung SQLite và thư mục ảnh trong `.shop-data/`. Máy chủ thử chỉ lắng nghe loopback; không chuyển tiếp cổng quản trị. Chạy lại build và khởi động lại máy chủ sau khi sửa mã nguồn.

## Chạy trên Sites

Worker phục vụ frontend và API cùng nguồn. Hosting dùng D1 (`DB`) cho dữ liệu, R2 (`BUCKET`) cho ảnh và biến môi trường riêng `SHOP_OWNER_EMAIL` để đối chiếu với email do dịch vụ đăng nhập của Sites xác thực. Sau khi bàn giao thành công, quyền chủ do tài khoản Hạt Mộc được chỉ định nắm giữ. Dùng `node build.mjs` để tạo `dist/server/index.js`, giữ cả thư mục `drizzle/` khi đóng gói migration. Các route sửa sản phẩm, tải ảnh và đọc đơn kiểm tra quyền phía server. Giữ Worker sau cổng đăng nhập Sites; không đưa bản Worker dùng các header danh tính này lên một endpoint cho phép khách tự cấp các header đó.

Mã nguồn và quyền xem website là hai thiết lập độc lập. Xem quyền truy cập hiện hành trong phần chia sẻ của Sites. Với link công khai, khách có thể xem sản phẩm và thêm giỏ ngay. Với link hạn chế, khách cần quyền xem Site trước khi vào cửa hàng. Quyền quản lý cửa hàng và quyền sở hữu GitHub, hosting, tên miền là các quyền riêng biệt. Các API của chủ vẫn yêu cầu đúng tài khoản.

## Chỗ sửa thường dùng

| Mục đích | Vị trí |
| --- | --- |
| Định dạng giá, ảnh và mẫu điền nhanh | `frontend/features/catalog.js` |
| Trang cửa hàng, chọn túi, giỏ và biểu mẫu nhận hàng | `frontend/app.js` |
| Trang tổng quan, điều hướng, ngôn ngữ và giao diện | `frontend/features/storefront.js`, `navigation.js`, `preferences.js`, `english.js` |
| Tìm hạt, so sánh giá cùng trọng lượng | `frontend/features/discovery.js` |
| Tra đơn và hiển thị phí giao | `backend/tracking.mjs`, `frontend/features/tracking.js` |
| Biểu mẫu quản lý, xử lý ảnh và xem đơn | `frontend/features/owner.js` |
| Giỏ riêng của khách và gọi API | `frontend/features/state.js` |
| Đọc danh mục và lưu giá, tồn từng quy cách | `backend/catalog.mjs` |
| Lập đơn, tính tiền, ghi nhận giá đã mua và hoàn tồn | `backend/orders.mjs` |
| Phân quyền, tuyến API và lưu ảnh | `backend/worker.mjs` |
| Bảng, ràng buộc và kiểm tra tồn khi đặt hàng | `drizzle/0000_shop.sql` |

Đơn và số túi được ghi trong cùng giao dịch. Khi giá hoặc tồn thay đổi, giỏ hiển thị giá mới hoặc số túi còn mua được. Khách bấm **Cập nhật túi này** để chấp nhận trước khi đặt. Nếu quy cách hết hàng hoặc ngừng bán thì xóa dòng đó. Thông tin giao hàng đang nhập được giữ khi chỉnh giỏ trong cùng cửa sổ thanh toán. Bấm gửi lại cùng yêu cầu sẽ trả về cùng đơn. Mỗi lần bán làm tăng phiên bản của sản phẩm để một màn hình sửa cũ không thể ghi đè tồn mới.



## Tài khoản và bàn giao

- **Đăng nhập → Khách mua hàng → Đăng ký tài khoản** sử dụng tên đăng nhập và mật khẩu từ 9 ký tự, tối đa 72 byte UTF-8. Bấm biểu tượng mắt để xem hoặc ẩn mật khẩu đang nhập. Lưu mã khôi phục hiển thị một lần. Quên mật khẩu dùng tên đăng nhập và mã này. Khôi phục hoặc đổi mật khẩu sẽ thu hồi phiên cũ và cấp mã khôi phục mới.
- Khách đã đăng nhập xem các đơn đặt trong phiên tài khoản tại **Tài khoản → Đơn của tôi**. Khách vãng lai có thể chọn túi và chỉnh giỏ. Đặt hàng và tra đơn yêu cầu một phiên tài khoản. API tra đơn đối chiếu tài khoản, mã đơn và số điện thoại. Đơn cũ được đặt khi chưa đăng nhập vẫn nằm trong màn hình của chủ, khách cần liên hệ cửa hàng để tra.
- Chủ ban đầu dùng danh tính Sites khi chưa có tài khoản Hạt Mộc nào giữ quyền chủ. Tài khoản Hạt Mộc vừa đăng ký luôn là khách. Để bàn giao, người nhận đăng ký trước. Chủ vào **Chủ cửa hàng → Bàn giao**, nhập tên đăng nhập của họ và gửi mã riêng. Mã hết hạn sau 30 phút; cấp mã mới sẽ thay mã đang chờ. Người nhận đăng nhập, vào **Tài khoản → Nhận bàn giao**, nhập mã. Việc nhận thành công chuyển quyền quản trị và gỡ khóa AI của chủ cũ.
- Khi thử hai vai trên localhost, sử dụng hai hồ sơ trình duyệt. Tài khoản shop đăng nhập qua cookie Secure/HttpOnly/SameSite; hai cổng trên cùng hostname có thể dùng chung cookie. Địa chỉ loopback dùng được để thử, triển khai thật cần HTTPS.
- Mật khẩu dùng bcryptjs 3.0.3 (cost 10, giới hạn 72 byte UTF-8), mã phiên và mã khôi phục lưu dạng băm. Phiên hết hạn sau 7 ngày. Có giới hạn tần suất cho đăng ký, đăng nhập, khôi phục và nhận mã. Thư viện bcryptjs và giấy phép đi kèm tại `backend/vendor/bcryptjs/`, từ https://github.com/dcodeIO/bcrypt.js/tree/v3.0.3.

## Chatbot dùng API

1. Tạo khóa tại [Groq Console](https://console.groq.com/keys) hoặc [Google AI Studio](https://aistudio.google.com/apikey).
2. Chủ mở **Chủ cửa hàng → Trợ lý AI**, chọn đúng nhà cung cấp, dán khóa và bấm **Kiểm tra và bật**. Hệ thống gửi một tin thử tới nhà cung cấp; chỉ ghi cấu hình mới sau khi thành công. Chủ có thể ngắt kết nối để xóa khóa. Nếu lượt kiểm tra trả lỗi, kiểm tra quyền dùng model, hạn mức và kết nối mạng của Worker.
3. Khách mở **Hỏi Hạt Mộc** ở góc dưới bên phải trên máy tính hoặc bấm biểu tượng trò chuyện ở cùng vị trí trên điện thoại. Khách vãng lai dùng được ngay. Khi chưa bật Groq/Gemini, hướng dẫn tự động trả lời các câu cơ bản về sản phẩm, quy cách, cách đặt hàng, giao hàng và tra đơn. Khi đã bật AI, backend gửi tối đa 7 lượt tin gần đây và dữ liệu công khai của tối đa 80 quy cách đang bán. Nội dung khách gõ được gửi đến nhà cung cấp đã chọn. Hệ thống không đọc hồ sơ cá nhân hoặc lịch sử đơn làm ngữ cảnh cho mô hình. Hội thoại được giữ trong bộ nhớ trang.
4. Endpoint `POST /api/chat` gọi Groq (`openai/gpt-oss-20b`) hoặc Gemini (`gemini-3.1-flash-lite`). Có giới hạn 12 yêu cầu/10 phút theo khách và 200 yêu cầu/ngày cho cửa hàng. Hạn mức và phí thực tế do tài khoản nhà cung cấp quyết định.
5. Biến bí mật `SHOP_CHAT_WRAP_KEY` chứa 32 byte ngẫu nhiên được mã hóa Base64. Worker dùng AES-GCM để mã hóa khóa API trước khi ghi D1. Giữ nguyên biến này qua các lần triển khai, lưu trong phần bí mật của dịch vụ hosting. Bản chạy local dùng khóa riêng trong `.shop-data/`. Khi chuyển sang host mới phải mang theo khóa mã hóa hoặc yêu cầu chủ nhập lại khóa nhà cung cấp.
