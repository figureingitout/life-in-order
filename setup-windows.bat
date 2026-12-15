@echo off
echo Setting up the Life In Order build project. This takes a few minutes.
cd /d "%~dp0"
call npx --yes create-expo-app@latest LifeInOrder --template blank
cd LifeInOrder
call npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill expo-notifications expo-audio react-native-svg expo-sensors expo-dev-client
copy /Y ..\App.js App.js
xcopy ..\src src /E /I /Y
node -e "const fs=require('fs');const c=JSON.parse(fs.readFileSync('app.json'));c.expo.name='LifeInOrder';c.expo.slug='life-in-order';c.expo.ios=Object.assign({},c.expo.ios,{bundleIdentifier:'com.figureingitout.lifeinorder'});c.expo.plugins=(c.expo.plugins||[]).filter(p=>(Array.isArray(p)?p[0]:p)!=='expo-audio').concat([['expo-audio',{microphonePermission:'Life In Order records only the conversations you choose to record, so the AI can find your to-dos.',enableBackgroundRecording:true}]]);fs.writeFileSync('app.json',JSON.stringify(c,null,2));"
call npm install -g eas-cli
echo.
echo Now log in to Expo (create a free account if you do not have one).
call eas login
call eas init
call eas build:configure
echo.
echo Setup finished. The project is in the LifeInOrder folder next to this file.
pause
