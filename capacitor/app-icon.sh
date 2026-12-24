#!/bin/sh
# The icon that follows the phone's own looks (24-12). Run after "npx capacitor-assets generate", whose plain icon stays for older phones.
# usage: sh app-icon.sh android | ios. The files in icon/ come from tools/make-app-icon.py
set -e
if [ "$1" = android ]; then # Android: the phone's own shape, night, and Android 13's themed colours
  RES=android/app/src/main/res
  mkdir -p $RES/drawable-night
  cp icon/android/drawable/*.xml $RES/drawable/; cp icon/android/drawable-night/*.xml $RES/drawable-night/; cp icon/android/mipmap-anydpi-v26/*.xml $RES/mipmap-anydpi-v26/
  grep -q '<monochrome' $RES/mipmap-anydpi-v26/ic_launcher.xml; exit
fi
# iPhone: Icon Composer's file with the same name as the plain icon; iOS 26 takes this one and makes light, dark, clear and tinted from it
export DEVELOPER_DIR=$(ls -d /Applications/Xcode_26*.app | sort -V | tail -1)/Contents/Developer
rm -rf ios/App/App/AppIcon.icon; cp -R icon/AppIcon.icon ios/App/App/AppIcon.icon
cat > icon.rb <<'RUBY'
require 'xcodeproj'
p = Xcodeproj::Project.open('ios/App/App.xcodeproj')
app = p.targets.find { |t| t.name == 'App' }
g = p.main_group.children.find { |c| c.display_name == 'App' } || p.main_group
f = g.new_file('AppIcon.icon'); f.last_known_file_type = 'folder.iconcomposer.icon'; f.explicit_file_type = nil
app.resources_build_phase.add_file_reference(f)
app.build_configurations.each { |c| c.build_settings['ASSETCATALOG_COMPILER_APPICON_NAME'] = 'AppIcon' }
p.save
RUBY
ruby -e "require 'xcodeproj'" 2> /dev/null || gem install xcodeproj --no-document > /dev/null 2>&1 || sudo gem install xcodeproj --no-document > /dev/null
ruby icon.rb
# Apple's own drawing of every look, to be seen before anybody installs it
TOOL="$DEVELOPER_DIR/../Applications/Icon Composer.app/Contents/Executables/ictool"; mkdir -p icon-looks
if [ -x "$TOOL" ]; then
  for LOOK in Default Dark TintedLight TintedDark ClearLight ClearDark; do
    "$TOOL" icon/AppIcon.icon --export-image --output-file "icon-looks/$LOOK.png" --platform iOS --rendition $LOOK --width 512 --height 512 --scale 1 > look.txt 2>&1 || echo "::warning title=icon $LOOK::$(head -c 900 look.txt | tr '\n' ' ')"
  done
  ls -l icon-looks
else echo "::warning title=icon::Icon Composer's drawing tool is not on this machine"; fi
