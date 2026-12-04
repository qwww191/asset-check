# จดรายจ่าย (Expense Tracker)

แอป Android จดบันทึกรายจ่ายภาษาไทย สกุลเงินบาท (฿) เขียนด้วย React Native (Expo SDK 58) + TypeScript
ข้อมูลทั้งหมดเก็บในเครื่องด้วย SQLite ใช้งานได้โดยไม่ต้องต่อเน็ต ยกเว้นโหมดที่ใช้ AI

## ทำอะไรได้

- **หน้าแรก**: ยอดจ่ายเดือนนี้เทียบกับงบ แถบความคืบหน้าเปลี่ยนสีเมื่อใช้ถึง 80% (ใกล้เต็มงบ) และ 100% (เกินงบ) มีขีดบอกตำแหน่ง "วันนี้ของเดือน" กราฟแท่ง/โดนัทแยกตามหมวดหมู่ และรายการล่าสุด 5 รายการ
- **เพิ่มรายการ** 3 โหมด
  - กรอกเอง: ยอดเงิน หมวดหมู่ วันที่ โน้ต
  - สแกนสลิป AI: ถ่ายรูปหรือเลือกรูปสลิป แล้ว Claude อ่านยอดเงิน วันที่ โน้ต หมวดหมู่ มาเติมในฟอร์มให้ตรวจก่อนบันทึก
  - พิมพ์ภาษาคน: พิมพ์ เช่น `กะเพรา 65 โค้ก 20` แล้ว Claude แตกเป็นรายการย่อย ตรวจแล้วกดบันทึกครั้งเดียว
- **ประวัติ**: กรองตามเดือนและหมวดหมู่ แตะเพื่อแก้ไข กดค้างเพื่อลบ ส่งออกเป็นไฟล์ CSV (เปิดใน Excel/Google Sheets ได้ ภาษาไทยไม่เพี้ยน)
- **ตั้งค่า**: ใส่ Anthropic API Key (ซ่อนตัวอักษร มีปุ่มทดสอบการเชื่อมต่อ) ตั้งงบรายเดือน เพิ่ม/ลบหมวดหมู่

## เริ่มใช้งานบนคอมพิวเตอร์

ต้องมี Node.js 22.13 ขึ้นไป

```sh
npm install
npx expo install --fix   # จัดเวอร์ชันแพ็กเกจให้ตรงกับ Expo SDK 58
npx tsc --noEmit         # ตรวจ TypeScript
npx expo start           # เปิดในแอป Expo Go (SDK 58) บนมือถือเพื่อทดลอง
```

ถ้า `npm install` ฟ้องว่าหาเวอร์ชันของแพ็กเกจไม่เจอ ให้รันคำสั่งนี้แทน เพื่อให้ Expo เลือกเวอร์ชันที่เข้ากันเอง

```sh
npx expo install expo-router expo-sqlite expo-secure-store expo-image-picker expo-file-system expo-sharing \
  expo-constants expo-linking expo-status-bar expo-splash-screen expo-system-ui expo-font \
  @expo/vector-icons react-native-svg react-native-safe-area-context react-native-screens
```

## บิลด์ไฟล์ APK

มี 3 ทาง เลือกทางใดทางหนึ่ง ไฟล์ที่ได้ติดตั้งบน Android ได้ทันที

### ทางที่ 1: บิลด์ในเครื่องตัวเองด้วยสคริปต์

ต้องมี **JDK 17** และ **Android SDK** (ตั้งตัวแปร `ANDROID_HOME`)

| ระบบ | ติดตั้ง JDK 17 | ค่า ANDROID_HOME ปกติ |
| --- | --- | --- |
| Windows | `choco install -y microsoft-openjdk17` | `%LOCALAPPDATA%\Android\Sdk` |
| macOS | `brew install --cask zulu@17` | `$HOME/Library/Android/sdk` |
| Linux (Ubuntu) | `sudo apt install openjdk-17-jdk` | `$HOME/Android/Sdk` |

Android SDK: ติดตั้ง Android Studio แล้วเปิด SDK Manager เลือก **Android 17.0 (API 37)** และ **Android SDK Build-Tools**

จากนั้นรัน

```sh
# macOS / Linux
bash scripts/build-apk.sh

# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
```

สคริปต์จะตรวจ JDK/Android SDK, รัน `npx expo prebuild --platform android`, รัน `assembleRelease`
แล้วก๊อปปี้ `app-release.apk` ออกมาเป็น **`app-expense.apk`** ที่โฟลเดอร์นอกสุดของโปรเจกต์

ทำเองทีละขั้นก็ได้

```sh
npx expo prebuild --platform android
cd android
./gradlew assembleRelease        # Windows ใช้ gradlew.bat assembleRelease
# ไฟล์อยู่ที่ android/app/build/outputs/apk/release/app-release.apk
```

APK ที่ได้เซ็นด้วย debug keystore ที่ Expo สร้างให้ เหมาะกับการลงเครื่องตัวเอง
ถ้าจะขึ้น Play Store ต้องสร้าง keystore ของตัวเอง หรือใช้ EAS Build โปรไฟล์ `production`

### ทางที่ 2: GitHub Actions (ไม่ต้องลงอะไรในเครื่อง)

push โปรเจกต์ขึ้น GitHub (branch `main`) แล้ว workflow `Build Android APK` จะบิลด์ให้เอง หรือกด **Actions > Build Android APK > Run workflow**
เมื่อเสร็จ ดาวน์โหลด `app-expense.apk` ได้จากหน้า **Releases** ของ repo (ไฟล์ตั้งค่าอยู่ที่ `.github/workflows/build-apk.yml`)

### ทางที่ 3: EAS Build (บิลด์บนคลาวด์ของ Expo)

```sh
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

โปรไฟล์ `preview` ใน `eas.json` ตั้ง `"buildType": "apk"` ไว้แล้ว เมื่อบิลด์เสร็จจะได้ลิงก์ดาวน์โหลดไฟล์ `.apk`

## รองรับ Android เวอร์ชันไหน

แอปติดตั้งและใช้งานได้บน **Android 14, 15, 16 และ 17** (และย้อนลงไปถึง Android 7) ตามค่ามาตรฐานของ Expo SDK 58

| ค่า | ระดับ | ความหมาย |
| --- | --- | --- |
| minSdkVersion | 24 (Android 7) | เวอร์ชันต่ำสุดที่ติดตั้งได้ |
| targetSdkVersion | 36 (Android 16) | ชุดพฤติกรรมที่แอปประกาศว่าทดสอบแล้ว บน Android 17 ระบบจะรันในโหมดเข้ากันได้ |
| compileSdkVersion | 37 (Android 17) | SDK ที่ใช้คอมไพล์ |

สิ่งที่ทำไว้ให้เข้ากับ Android 14 ถึง 17

- **รูปภาพ**: เลือกรูปผ่าน Photo Picker ของระบบ จึงไม่ต้องขอสิทธิ์อ่านรูปทั้งเครื่อง แอปขอแค่สิทธิ์กล้อง (ขอตอนกดถ่ายรูปครั้งแรก) และปิดสิทธิ์ไมโครโฟนที่ไม่ได้ใช้
- **จอแบบ edge-to-edge** (บังคับตั้งแต่ Android 15): ทุกหน้าเว้นขอบตามแถบสถานะและแถบนำทางเอง และปุ่มล่างจอขยับหนีคีย์บอร์ด
- **ปุ่มย้อนกลับแบบ predictive back** (Android 16): ปิดไว้ใน `app.json` เพื่อให้ปุ่มย้อนกลับทำงานแบบเดิมอย่างคงที่
- **เครือข่าย**: เรียก API ผ่าน HTTPS เท่านั้น
- **หน่วยความจำแบบ 16 KB page** (Android 15 ขึ้นไป): ไลบรารี native ของ Expo SDK 58 รองรับอยู่แล้ว

ถ้าต้องการให้ติดตั้งได้ **เฉพาะ Android 14 ขึ้นไป** ให้รัน `npx expo install expo-build-properties` แล้วเพิ่มใน `plugins` ของ `app.json`

```json
["expo-build-properties", { "android": { "minSdkVersion": 34 } }]
```

## ตั้งค่า API Key

1. สร้าง Key ที่ Claude Console (https://platform.claude.com/)
2. เปิดแอป > ตั้งค่า > วาง Key > กด **ทดสอบการเชื่อมต่อ** > กด **บันทึก**

Key เก็บด้วย `expo-secure-store` (เข้ารหัสด้วย Android Keystore) และส่งไปที่ `api.anthropic.com` โดยตรงเท่านั้น
รุ่นโมเดลเริ่มต้นคือ `claude-sonnet-5-5` แก้ได้ในหน้าตั้งค่าเมื่อมีรุ่นใหม่ โดยไม่ต้องบิลด์แอปใหม่
การเรียก AI แต่ละครั้งมีค่าใช้จ่ายตามบัญชี Anthropic ของคุณ และรูปสลิปหรือข้อความที่พิมพ์จะถูกส่งไปประมวลผลที่ Anthropic

## โครงสร้างโปรเจกต์

```
src/app/                 หน้าจอ (Expo Router)
  _layout.tsx            เปิดฐานข้อมูล + Stack
  (tabs)/                แท็บ: index (หน้าแรก), add, history, settings
  transaction/[id].tsx   หน้าแก้ไขรายการ
src/components/          ชิ้นส่วน UI (ฟอร์ม, กราฟ, การ์ดงบ, ปฏิทิน)
src/db/                  ตาราง categories / transactions / budgets และคำสั่ง SQL
src/lib/                 Claude API, SecureStore, CSV, วันที่, จำนวนเงิน, ธีม
scripts/                 สคริปต์บิลด์ APK
```

## ข้อมูลทางเทคนิค

- เวอร์ชันฐานข้อมูลเก็บใน `PRAGMA user_version` เพิ่มขั้นตอนอัปเกรดได้ที่ `src/db/schema.ts`
- งบรายเดือนเก็บในตาราง `budgets` แถวที่ `month = 'default'` (ใช้กับทุกเดือน)
- ลบหมวดหมู่แล้ว รายการในหมวดนั้นจะย้ายไปหมวด "อื่นๆ" ซึ่งเป็นหมวดสำรองที่ลบไม่ได้
- เรียก Messages API ด้วย `anthropic-version: 2026-10-21` และ structured outputs (`output_config.format`) เพื่อให้ได้ JSON ตรงตาม schema
