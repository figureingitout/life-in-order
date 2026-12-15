@echo off
cd /d "%~dp0"
if not exist LifeInOrder (
  echo First run: creating the project. This takes a few minutes.
  call npx --yes create-expo-app@latest LifeInOrder --template blank
  cd LifeInOrder
  call npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill expo-notifications expo-audio react-native-svg expo-sensors
  cd ..
)
cd LifeInOrder
copy /Y ..\App.js App.js
xcopy ..\src src /E /I /Y
echo.
echo Starting Expo. Scan the QR code with your phone camera or Expo Go.
call npx expo start -c
pause
