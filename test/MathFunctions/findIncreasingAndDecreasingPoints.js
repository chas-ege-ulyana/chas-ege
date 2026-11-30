'use strict';
// Тест: целые точки промежутков монотонности (lib/math_functions.js).
// Перенесено из node-unit-tests-math-functions.js в покадровую раскладку.
const { loadMathFunctions, seedRandomForModule, threeExtremums } = require('../helpers/math-functions.js');

module.exports = function registerFindIncreasingAndDecreasingPointsTests(QUnit) {
    seedRandomForModule(QUnit, 'Math Functions: целые точки промежутков монотонности');
    const { findIncreasingAndDecreasingPoints, findIncreasingIntegerPoints, findDecreasingIntegerPoints } = loadMathFunctions([
        'findIncreasingAndDecreasingPoints', 'findIncreasingIntegerPoints', 'findDecreasingIntegerPoints',
    ]);

    QUnit.module('Math Functions: целые точки промежутков монотонности');

    QUnit.test('findIncreasingAndDecreasingPoints', function (assert) {
        const intervals = { increasingIntervals: [[-7, -4], [0, 3]], decreasingIntervals: [[-4, 0], [3, 6]] };
        assert.deepEqual(findIncreasingAndDecreasingPoints(intervals, -7, 6),
            { increasingPoints: [-6, -5, -4, 0, 1, 2, 3], decreasingPoints: [-4, -3, -2, -1, 0, 3, 4, 5] },
            'точки экстремума входят в оба соседних промежутка, концы интервала не входят');
        assert.deepEqual(findIncreasingAndDecreasingPoints(intervals, -7, 6, true, true),
            { increasingPoints: [-7, -6, -5, -4, 0, 1, 2, 3], decreasingPoints: [-4, -3, -2, -1, 0, 3, 4, 5, 6] },
            'includeMinX и includeMaxX добавляют концы');
        assert.deepEqual(findIncreasingAndDecreasingPoints({ increasingIntervals: [], decreasingIntervals: [] }, -7, 6),
            { increasingPoints: [], decreasingPoints: [] }, 'промежутков нет');
    });

    QUnit.test('findIncreasingIntegerPoints и findDecreasingIntegerPoints: целые экстремумы', function (assert) {
        assert.deepEqual(findIncreasingIntegerPoints(threeExtremums, -7, 6), [-6, -5, -4, 0, 1, 2, 3], 'возрастание');
        assert.deepEqual(findDecreasingIntegerPoints(threeExtremums, -7, 6), [-4, -3, -2, -1, 0, 3, 4, 5], 'убывание');
    });

    QUnit.test('findIncreasingIntegerPoints и findDecreasingIntegerPoints: нецелые экстремумы', function (assert) {
        // cos x на (-7; 7): экстремумы в 0, ±π, ±2π
        assert.deepEqual(findIncreasingIntegerPoints(Math.cos, -7, 7), [-3, -2, -1, 0, 4, 5, 6], 'возрастание');
        assert.deepEqual(findDecreasingIntegerPoints(Math.cos, -7, 7), [-6, -5, -4, 0, 1, 2, 3], 'убывание');
    });

    QUnit.test('findIncreasingIntegerPoints и findDecreasingIntegerPoints: как в задаче 697896', function (assert) {
        // Функция возрастает на [-3,5; -1,5] и на [4,5; 6), определена на (-5; 6):
        // в ответ входят точки -3, -2 и 5, их сумма равна 0
        const derivative = x => (x + 3.5) * (x + 1.5) * (x - 4.5);
        const func = x => x * x * x * x / 4 + x * x * x / 6 - 8.625 * x * x - 23.625 * x;
        assert.ok(Math.abs((func(1.001) - func(0.999)) / 0.002 - derivative(1)) < 1e-3, 'первообразная подобрана верно');
        const points = findIncreasingIntegerPoints(func, -5, 6);
        assert.deepEqual(points, [-3, -2, 5], 'целые точки промежутков возрастания');
        assert.equal(points.reduce((a, b) => a + b, 0), 0, 'сумма равна 0');
        assert.deepEqual(findDecreasingIntegerPoints(func, -5, 6), [-4, -1, 0, 1, 2, 3, 4], 'целые точки промежутков убывания');
    });

    QUnit.test('findIncreasingIntegerPoints и findDecreasingIntegerPoints: строгий режим', function (assert) {
        // x³ - 12x: максимум в -2, минимум в 2
        const func = x => x * x * x - 12 * x;
        assert.deepEqual(findIncreasingIntegerPoints(func, -5, 5), [-4, -3, -2, 2, 3, 4], 'по умолчанию точки экстремума входят');
        assert.deepEqual(findDecreasingIntegerPoints(func, -5, 5), [-2, -1, 0, 1, 2], 'по умолчанию точки экстремума входят');
        const strict = [undefined, undefined, undefined, true];
        const increasing = findIncreasingIntegerPoints(func, -5, 5, ...strict);
        const decreasing = findDecreasingIntegerPoints(func, -5, 5, ...strict);
        assert.deepEqual(increasing, [-4, -3, 3, 4], 'строго: производная положительна');
        assert.deepEqual(decreasing, [-1, 0, 1], 'строго: производная отрицательна');
        const slope = x => 3 * x * x - 12;
        assert.ok(increasing.every(x => slope(x) > 0) && decreasing.every(x => slope(x) < 0), 'знак производной в точках соответствует');
        assert.deepEqual(increasing.concat(decreasing).filter(x => slope(x) === 0), [], 'точек с нулевой производной в ответе нет');
    });

    QUnit.test('findIncreasingIntegerPoints: строгий режим исключает только точки экстремума', function (assert) {
        // У x³ в нуле производная равна нулю, но экстремума нет: точка остаётся в ответе
        assert.deepEqual(findIncreasingIntegerPoints(x => x * x * x, -3, 3, undefined, undefined, undefined, true), [-2, -1, 0, 1, 2],
            'стационарная точка перегиба не исключается');
    });

    QUnit.test('findIncreasingAndDecreasingPoints: строгий режим', function (assert) {
        const intervals = { increasingIntervals: [[-7, -4], [0, 3]], decreasingIntervals: [[-4, 0], [3, 6]] };
        assert.deepEqual(findIncreasingAndDecreasingPoints(intervals, -7, 6, false, false, true),
            { increasingPoints: [-6, -5, 1, 2], decreasingPoints: [-3, -2, -1, 4, 5] }, 'точки экстремума -4, 0 и 3 не входят');
        assert.deepEqual(findIncreasingAndDecreasingPoints(intervals, -7, 6, true, true, true),
            { increasingPoints: [-7, -6, -5, 1, 2], decreasingPoints: [-3, -2, -1, 4, 5, 6] }, 'концы области определения включаются флагами, как и раньше');
    });

    QUnit.test('findIncreasingIntegerPoints и findDecreasingIntegerPoints: монотонная функция', function (assert) {
        assert.deepEqual(findIncreasingIntegerPoints(x => x * x * x, -3, 3), [-2, -1, 0, 1, 2], 'x³ возрастает всюду');
        assert.deepEqual(findDecreasingIntegerPoints(x => x * x * x, -3, 3), [], 'убывания нет');
    });
};
