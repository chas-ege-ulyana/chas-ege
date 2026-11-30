'use strict';
// Тест: isCloseToInteger (lib/math_functions.js).
// Перенесено из node-unit-tests-math-functions.js в покадровую раскладку.
const { loadMathFunctions, seedRandomForModule } = require('../helpers/math-functions.js');

module.exports = function registerIsCloseToIntegerTests(QUnit) {
    seedRandomForModule(QUnit, 'Math Functions: isCloseToInteger');
    const { isCloseToInteger } = loadMathFunctions([
        'isCloseToInteger',
    ]);

    QUnit.module('Math Functions: isCloseToInteger');

    QUnit.test('isCloseToInteger', function (assert) {
        assert.strictEqual(isCloseToInteger(3, 0), true, 'целое число при нулевом допуске');
        assert.strictEqual(isCloseToInteger(2.95, 0.1), true, '2,95 при допуске 0,1');
        assert.strictEqual(isCloseToInteger(3.05, 0.1), true, '3,05 при допуске 0,1');
        assert.strictEqual(isCloseToInteger(2.8, 0.1), false, '2,8 при допуске 0,1');
        assert.strictEqual(isCloseToInteger(-0.15, 0.2), true, 'отрицательное число рядом с нулём');
        assert.strictEqual(isCloseToInteger(-3.9, 0.2), true, '-3,9 при допуске 0,2');
        assert.strictEqual(isCloseToInteger(-3.5, 0.2), false, '-3,5 при допуске 0,2');
        assert.strictEqual(isCloseToInteger(2.5, 0.5), true, 'граница допуска входит');
        assert.strictEqual(isCloseToInteger(2.5, 0.49), false, 'чуть меньше границы');
        assert.strictEqual(isCloseToInteger(NaN, 1), false, 'NaN');
    });
};
