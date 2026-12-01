Output media/demo.gif
Output media/demo.mp4

Set Shell zsh
Set FontSize 15
Set Width 1280
Set Height 720
Set Padding 16
Set TypingSpeed 70ms
Set Theme "Catppuccin Mocha"

Hide
Type "cd /Users/Shared/pi-splash-server && clear && OPENAI_API_KEY=demo pi --offline -ne -e ./extensions/splash.ts --model openai/gpt-4.1 --thinking off"
Enter
Wait+Screen@30s /splash/
Sleep 2s
Show

Sleep 1.5s
Type@180ms "/splash start "
Sleep 4s
Type@200ms "q5"
Sleep 3s
Backspace 2
Type@200ms "gptq"
Sleep 2s
Tab
Sleep 1s
Enter
Wait+Screen@20s /splash: /
Sleep 8s

Hide
Wait+Screen@5m /Splash ready/
Show
Sleep 3s

Type "Read README.md. What does this extension do? Two sentences."
Sleep 1s
Enter
Sleep 3s
Wait+Screen@3m /\n─{80}[^\n]*\n[^\n]*\n─{80}/
Sleep 10s
