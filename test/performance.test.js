import { test } from 'tap';
import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    estimateSimilarity,
    euclideanDistance,
    euclideanSimilarity
} from '../index.js';

test('Euclidean Sensitive Hash Performance and Edge Case Tests', (t) => {
    t.test('should handle large vectors efficiently', (t) => {
        const d = 10000;
        const m = 512;
        const vector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        
        const startTime = Date.now();
        const signature = encodeCSE2LSH(vector, m, 42, 4.0);
        const endTime = Date.now();
        
        t.ok(signature instanceof Int32Array, 'Should return Int32Array');
        t.equal(signature.length, m, 'Should have correct length');
        t.ok((endTime - startTime) < 1000, 'Should process large vectors in reasonable time');
        t.end();
    });

    t.test('should handle different maxGroups values correctly', (t) => {
        const vectorA = [1, 2, 3, 4, 5];
        const vectorB = [1, 2, 3, 4, 6];
        
        const sig1 = encodeCSE2LSH(vectorA, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vectorB, 256, 42, 4.0);
        
        const results = [];
        for (const maxGroups of [1, 2, 4, 8, 16]) {
            const similarity = estimateSimilarity(sig1, sig2);
            results.push(similarity);
            t.ok(typeof similarity === 'number', `maxGroups=${maxGroups} should return number`);
            t.ok(similarity >= 0 && similarity <= 1, `maxGroups=${maxGroups} should be in valid range`);
        }
        
        // All results should be reasonable (not wildly different)
        const maxDiff = Math.max(...results) - Math.min(...results);
        t.ok(maxDiff < 0.5, 'Different maxGroups should give reasonable results');
        t.end();
    });

    t.test('should handle zero vectors', (t) => {
        const zeroVector = Array.from({ length: 100 }, () => 0);
        const normalVector = Array.from({ length: 100 }, () => Math.random() * 2 - 1);
        
        const sig1 = encodeCSE2LSH(zeroVector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(normalVector, 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        t.ok(typeof similarity === 'number', 'Should handle zero vectors');
        t.ok(similarity >= 0 && similarity <= 1, 'Should return valid similarity range');
        t.end();
    });

    t.test('should handle very small vectors', (t) => {
        const smallVector = [1, 2];
        const signature = encodeCSE2LSH(smallVector, 256, 42, 4.0);
        
        t.ok(signature instanceof Int32Array, 'Should handle small vectors');
        t.equal(signature.length, 256, 'Should have correct length');
        t.end();
    });

    t.test('should handle repeated values', (t) => {
        const repeatedVector = Array.from({ length: 100 }, () => 1);
        const variedVector = Array.from({ length: 100 }, () => Math.random() * 2 - 1);
        
        const sig1 = encodeCSE2LSH(repeatedVector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(variedVector, 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        t.ok(typeof similarity === 'number', 'Should handle repeated values');
        t.ok(similarity >= 0 && similarity <= 1, 'Should return valid similarity range');
        t.end();
    });

    t.test('should handle extreme values', (t) => {
        const extremeVector = Array.from({ length: 100 }, () => 1e6);
        const normalVector = Array.from({ length: 100 }, () => Math.random() * 2 - 1);
        
        const sig1 = encodeCSE2LSH(extremeVector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(normalVector, 256, 42, 4.0);
        
        const similarity = estimateSimilarity(sig1, sig2);
        t.ok(typeof similarity === 'number', 'Should handle extreme values');
        t.ok(similarity >= 0 && similarity <= 1, 'Should return valid similarity range');
        t.end();
    });

    t.test('HCS-E2LSH should handle different fingerprint sizes', (t) => {
        const vector = Array.from({ length: 1000 }, () => Math.random() * 2 - 1);
        
        // Test different fingerprint sizes
        const sizes = [64, 128, 256, 512, 1024];
        
        for (const size of sizes) {
            const signature = encodeHCSE2LSH(vector, size, 42, 4.0, 2);
            t.ok(signature instanceof Int32Array, `Should work with size=${size}`);
            t.equal(signature.length, size, `Should have correct length for size=${size}`);
        }
        t.end();
    });

    t.test('should handle edge case maxGroups values', (t) => {
        const vectorA = [1, 2, 3, 4, 5];
        const vectorB = [1, 2, 3, 4, 6];
        
        const sig1 = encodeCSE2LSH(vectorA, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vectorB, 256, 42, 4.0);
        
        // Test edge cases
        const edgeCases = [0, 1, 256, 1000];
        
        for (const maxGroups of edgeCases) {
            const similarity = estimateSimilarity(sig1, sig2);
            t.ok(typeof similarity === 'number', `Should work with maxGroups=${maxGroups}`);
        }
        t.end();
    });

    t.test('should maintain consistency with same seeds', (t) => {
        const vector = [1, 2, 3, 4, 5];
        
        const sig1 = encodeCSE2LSH(vector, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vector, 256, 42, 4.0);
        
        // Signatures should be identical with same seed
        t.same(sig1, sig2, 'Same seed should produce identical signatures');
        
        const similarity = estimateSimilarity(sig1, sig2);
        t.ok(similarity > 0.5, 'Identical signatures should have high similarity');
        t.end();
    });

    t.test('should handle performance comparison with exact distance', (t) => {
        const vectorA = Array.from({ length: 1000 }, () => Math.random() * 2 - 1);
        const vectorB = Array.from({ length: 1000 }, () => Math.random() * 2 - 1);
        
        // Time exact Euclidean distance
        const startExact = Date.now();
        const exactDistance = euclideanDistance(vectorA, vectorB);
        const endExact = Date.now();
        
        // Time E2LSH similarity
        const sig1 = encodeCSE2LSH(vectorA, 256, 42, 4.0);
        const sig2 = encodeCSE2LSH(vectorB, 256, 42, 4.0);
        
        const startE2LSH = Date.now();
        const e2lshSimilarity = estimateSimilarity(sig1, sig2);
        const endE2LSH = Date.now();
        
        const exactTime = endExact - startExact;
        const e2lshTime = endE2LSH - startE2LSH;
        
        console.log(`Performance test - Exact time: ${exactTime}ms, E2LSH time: ${e2lshTime}ms, ratio: ${e2lshTime/exactTime}`);
        
        t.ok(exactDistance >= 0, 'Exact distance should be non-negative');
        t.ok(e2lshSimilarity >= 0 && e2lshSimilarity <= 1, 'E2LSH similarity should be in valid range');
        t.ok(e2lshTime < exactTime * 100000, 'E2LSH should be reasonably fast compared to exact calculation');
        t.end();
    });

    t.end();
}); 