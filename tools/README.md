# Инструменты разработки VCO

Все команды запускаются из этой папки (нужен Node.js 18+).

## Тесты анимации рига (33 проверки)

```
npm i three@0.128.0
sed -i "s|from 'three';|from '../../../build/three.module.js';|" node_modules/three/examples/jsm/loaders/GLTFLoader.js
node animtest.mjs
```

`animcore.mjs` — эталонный код процедурной анимации. Он копируется в `index.html` дословно (без строки `import` и слов `export`) — при правках синхронизируй оба файла.

## Полный smoke-тест игры headless (18 проверок)

```
npm i jsdom three@0.128.0
node undraco.mjs   # декодирует DRACO-GLB в glbs-plain/ для симуляции
node gamesim.mjs
```

Симулирует: регистрацию, вход, ходьбу, прыжок, магазин, стрельбу, полицию, взлом банкомата, езду с дрифтом, работу. Ловит runtime-ошибки и проверяет, что все GLB загружаются.
