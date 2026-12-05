# จดรายจ่าย (ออฟไลน์)

แอป Android จดรายรับรายจ่ายที่ทำงานในเครื่องทั้งหมด ไม่ขอสิทธิ์อินเทอร์เน็ต

- `web/` คือตัวแอป (หน้าเว็บหน้าเดียว) ชุดเดียวกับเว็บตัวอย่าง
- `scripts/make-www.mjs` รวมไฟล์ที่แอปต้องใช้แบบออฟไลน์ไว้ใน `www/` (ฟอนต์ไอคอน ตัวอ่านสลิป Tesseract และโมเดล)
- `App.tsx` คือเปลือก React Native (Expo) ที่เปิด `www/index.html` ใน WebView และดูแลปุ่มย้อนกลับ สีแถบสถานะ กับการแชร์ไฟล์ส่งออก
- ข้อมูลเก็บใน IndexedDB ของแอป รูปสลิปเก็บแยกรายการ

## สร้าง APK

GitHub Actions (`.github/workflows/build-offline-apk.yml`) สร้างให้ทุกครั้งที่ push เข้า branch `expense-offline-apk`
ไฟล์ `app-expense-offline.apk` อยู่ในหน้า Releases ใต้แท็ก `expense-offline-apk`

สร้างเองในเครื่อง (ต้องมี Node 22, JDK 17, Android SDK):

```sh
npm install && npx expo install --fix
node scripts/make-www.mjs
npx expo prebuild --platform android --clean
mkdir -p android/app/src/main/assets && cp -r www android/app/src/main/assets/www
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
```
