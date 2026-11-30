'use strict';
// Тест: экспорт функций lib/math_functions.js в глобальную область после загрузки бандла.
// Проверяется build/lib/chas-lib.js (нужен grunt).
// Перенесено из node-unit-tests-math-functions.js в покадровую раскладку.
const fs = require('fs');
const path = require('path');
const { seedRandomForModule } = require('../helpers/math-functions.js');

module.exports = function registerExportsTests(QUnit) {
    seedRandomForModule(QUnit, 'Math Functions: экспорт');

    QUnit.module('Math Functions: экспорт');

    QUnit.test('все функции файла доступны глобально после загрузки chas-lib.js', function (assert) {
        const source = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'math_functions.js'), 'utf8');
        const names = [];
        source.replace(/^function ([A-Za-z0-9_]+)/gm, function (match, name) {
            names.push(name);
        });
        assert.ok(names.length >= 36, 'в файле найдено функций: ' + names.length);
        const missing = names.filter(name => typeof global[name] !== 'function');
        assert.deepEqual(missing, [], 'каждая объявленная функция экспортирована');
        const mismatched = names.filter(name => typeof global[name] === 'function' && global[name].name !== name);
        assert.deepEqual(mismatched, [], 'под каждым именем лежит одноимённая функция');
    });
};
