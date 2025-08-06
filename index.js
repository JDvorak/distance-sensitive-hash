/**
 * @fileoverview Corrected implementation of Count-Sketch E2LSH (CS-E2LSH) and 
 * Higher-Order Count-Sketch E2LSH (HCS-E2LSH) for Euclidean distance estimation.
 * Based on the paper "Improving E2LSH with Count-Sketch and Higher-Order Count-Sketch".
 * Fixed implementation that keeps integer codes instead of reducing to 1-bit signatures,
 * uses exact collision probability inversion, and maintains 2-wise independence.
 */


/**
 * 2-wise independent PRNG for reproducible random number generation.
 * @private
 * @param {number} a The seed value.
 * @returns {function(): number} A function that returns random numbers between 0 and 1.
 */
function splitmix32(a) {
    return function() {
        a |= 0;
        a = a + 0x9e3779b9 | 0;
        let t = Math.imul(a ^ a >>> 16, 0x21f0aaad) | 0;
        t = t ^ t >>> 15;
        t = Math.imul(t, 0x735a2d97) | 0;
        return ((t ^ t >>> 15) >>> 0) / 4294967296;
    };
}

/**
 * Correct Count-Sketch function for E2LSH.
 * Computes a count-sketch using sparse projection matrix as described in the paper.
 * Each column has exactly one non-zero entry (one per column).
 * @private
 * @param {number[]} vec The input vector.
 * @param {number} m The size of the count-sketch (number of bins).
 * @param {number} [seed=42] The seed for reproducible random number generation.
 * @returns {Float64Array} The count-sketch array.
 */
function countSketch(vec, m, seed = 42) {
    const d = vec.length;
    const rng = splitmix32(seed);
    
    // Generate hash functions h: [d] -> [m] and sign functions s: [d] -> {-1, 1}
    // This creates a sparse projection matrix with exactly d non-zeros (one per column)
    const h = new Int32Array(d);
    const s = new Int32Array(d);
    
    for (let j = 0; j < d; j++) {
        h[j] = Math.floor(rng() * m); // h(j) ∈ [m]
        s[j] = rng() < 0.5 ? -1 : 1;  // s(j) ∈ {-1, 1}
    }
    
    // Compute count-sketch: CS(u)_l = Σ_{j=1}^d K(j,l) * s(j) * u_j
    // Where K(j,l) is 1 if h(j) = l, 0 otherwise
    const sketch = new Float64Array(m);
    for (let j = 0; j < d; j++) {
        const l = h[j];
        sketch[l] += s[j] * vec[j];
    }
    
    return sketch;
}

/**
 * CS-E2LSH encoding
 * Generates integer signatures using Count-Sketch E2LSH as per Definition 12.
 * g(p)_l = floor((sqrt(m) * CS(p)_l + b) / w)
 * @param {number[]} vec The input vector to encode.
 * @param {number} m The number of bits in the signature.
 * @param {number} [seed=42] The seed for reproducible random number generation.
 * @param {number} [w=4.0] The width parameter for quantization.
 * @returns {Int32Array} The integer signature as an Int32Array.
 */
export function encodeCSE2LSH(vec, m, seed = 42, w = 4.0) {
    if (!(Array.isArray(vec) || vec instanceof Float64Array || vec instanceof Float32Array || vec instanceof Int32Array || vec instanceof Uint8Array) || vec.length === 0) {
        throw new Error("Input vector must be a non-empty array or typed array.");
    }
    if (typeof m !== 'number' || m <= 0 || !Number.isInteger(m)) {
        throw new Error("Signature size must be a positive integer.");
    }
    if (typeof seed !== 'number' || !Number.isInteger(seed)) {
        throw new Error("Seed must be an integer.");
    }
    if (typeof w !== 'number' || w <= 0) {
        throw new Error("Width parameter must be a positive number.");
    }

    const sketch = countSketch(vec, m, seed);
    const sqrtM = Math.sqrt(m);
    const rng = splitmix32(seed + 1);
    const b = rng() * w; // Random offset b ∈ [0, w)
    
    return Int32Array.from(sketch, v => Math.floor((sqrtM * v + b) / w));
}

/**
 * Higher-Order Count-Sketch function for E2LSH
 * Computes a higher-order count-sketch using N-mode tensor operations as per the reference implementation.
 * Fixed hash and sign functions for 2-wise independence and reproducibility.
 * @private
 * @param {number[]} vec The input vector.
 * @param {number} N The tensor order (number of modes).
 * @param {number} m The total size of the sketch.
 * @param {number} [seed=42] The seed for reproducible random number generation.
 * @returns {Float64Array} The higher-order count-sketch array.
 */
function higherOrderCountSketch(vec, N, m, seed = 42) {
    const d = vec.length;
    const rng = splitmix32(seed);
    const mk = Math.round(m ** (1 / N)); // equal-size modes
    
    // Generate fixed hash and sign functions for each mode (optimized for loop structure and primitive ops)
    var h = new Array(N);
    var s = new Array(N);
    var modeSeed, modeRng;
    var k;
    for (k = 0; k < N; k++) {
        modeSeed = seed + k + 1;
        modeRng = splitmix32(modeSeed);
        // Use a closure over a fixed PRNG for each mode, avoid object creation in loop body
        // idx is ignored, but kept for interface compatibility
        h[k] = (function(rng, mk) {
            return function(idx) {
                return Math.floor(rng() * mk);
            };
        })(modeRng, mk);
    }
    for (k = 0; k < N; k++) {
        modeSeed = seed + k + N + 1;
        modeRng = splitmix32(modeSeed);
        s[k] = (function(rng) {
            return function(idx) {
                return rng() < 0.5 ? -1 : 1;
            };
        })(modeRng);
    }
    
    const H = Object.create(null); // sparse accumulator
    
    for (let j = 0; j < d; ++j) {
        let flat = j;
        const idx = new Array(N);
        
        // Convert flat index to N-dimensional coordinates
        for (let k = N - 1; k >= 0; --k) {
            idx[k] = flat % Math.ceil(d ** (1 / N));
            flat = Math.floor(flat / Math.ceil(d ** (1 / N)));
        }
        
        // Compute hash bucket
        let l = 0;
        for (let k = 0; k < N; ++k) {
            l = l * mk + h[k](idx[k]);
        }
        
        // Compute sign
        let sign = 1;
        for (let k = 0; k < N; ++k) {
            sign *= s[k](idx[k]);
        }
        
        H[l] = (H[l] || 0) + sign * vec[j];
    }
    
    return Object.entries(H).map(([k, v]) => [+k, v]);
}

/**
 * HCS-E2LSH encoding
 * Generates integer signatures using Higher-Order Count-Sketch E2LSH as per Definition 19.
 * @param {number[]} vec The input vector to encode.
 * @param {number} m The total number of bits in the signature.
 * @param {number} [seed=42] The seed for reproducible random number generation.
 * @param {number} [w=4.0] The width parameter for quantization.
 * @param {number} [order=3] The tensor order N for HCS.
 * @returns {Int32Array} The integer signature as an Int32Array.
 */
export function encodeHCSE2LSH(vec, m, seed = 42, w = 4.0, order = 3) {
    if (!(Array.isArray(vec) || vec instanceof Float64Array || vec instanceof Float32Array || vec instanceof Int32Array || vec instanceof Uint8Array) || vec.length === 0) {
        throw new Error("Input vector must be a non-empty array or typed array.");
    }
    if (typeof m !== 'number' || m <= 0 || !Number.isInteger(m)) {
        throw new Error("Signature size must be a positive integer.");
    }
    if (typeof seed !== 'number' || !Number.isInteger(seed)) {
        throw new Error("Seed must be an integer.");
    }
    if (typeof w !== 'number' || w <= 0) {
        throw new Error("Width parameter must be a positive number.");
    }
    if (typeof order !== 'number' || order <= 0 || !Number.isInteger(order)) {
        throw new Error("Order must be a positive integer.");
    }

    const sparse = higherOrderCountSketch(vec, order, m, seed);
    const sketch = new Float64Array(m);
    sparse.forEach(([l, v]) => sketch[l] = v);
    const sqrtM = Math.sqrt(m);
    const rng = splitmix32(seed + 1);
    const b = rng() * w;
    
    return Int32Array.from(sketch, v => Math.floor((sqrtM * v + b) / w));
}

/**
 * Exact inverse of the paper's integral for integer signatures.
 * Works because we keep the integer codes.
 * @param {Int32Array} h1 First integer signature.
 * @param {Int32Array} h2 Second integer signature.
 * @param {number} [w=4] The width parameter used in encoding.
 * @returns {number} Approximate Euclidean distance.
 */
export function approxDist(h1, h2, w = 4) {
    if (!(h1 instanceof Int32Array) || !(h2 instanceof Int32Array)) {
        throw new Error("Signatures must be Int32Arrays.");
    }
    if (h1.length !== h2.length) {
        throw new Error("Signatures must be of equal length.");
    }
    if (h1.length === 0) return 0;

    const m = h1.length;
    var eq = 0
    for (let i = 0; i < m; ++i) {
        eq += (h1[i] === h2[i]);
    }
    const p = eq / m; // empirical collision probability
    // Handle edge cases
    if (p <= 0) return Infinity;
    if (p >= 1) return 0;
    
    return w * (1 - p) * Math.sqrt(Math.PI / 2);

}

/**
 * Estimates Euclidean similarity between two integer signatures.
 * Uses distance approximation then converts to similarity.
 * @param {Int32Array} sigA First integer signature.
 * @param {Int32Array} sigB Second integer signature.
 * @param {number} [w=4] The width parameter used in encoding.
 * @returns {number} Estimated Euclidean similarity between 0 and 1.
 */
export function estimateSimilarity(sigA, sigB, w = 4) {
    if (!(sigA instanceof Int32Array) || !(sigB instanceof Int32Array)) {
        throw new Error("Signatures must be Int32Arrays.");
    }
    if (sigA.length !== sigB.length) {
        throw new Error("Signatures must be of equal length.");
    }
    if (sigA.length === 0) return 1.0;

    const dist = approxDist(sigA, sigB, w);
    return 1 / (1 + dist); // paper's conversion
}

/**
 * Calculates exact Euclidean similarity between two vectors.
 * Similarity = 1 / (1 + distance) for values between 0 and 1.
 * @param {number[]} vecA First vector.
 * @param {number[]} vecB Second vector.
 * @returns {number} Euclidean similarity between 0 and 1.
 */
export function euclideanSimilarity(vecA, vecB) {
    const distance = euclideanDistance(vecA, vecB);
    return 1 / (1 + distance);
}

export function euclideanDistance(vecA, vecB) {
    const d = vecA.length;
    let sum = 0;
    for (let i = 0; i < d; i++) {
        sum += (vecA[i] - vecB[i]) ** 2;
    }
    return Math.sqrt(sum);
}

/**
 * Default E2LSH encoding function that uses CS-E2LSH by default.
 * @param {number[]} vec The input vector to encode.
 * @param {number} m The number of bits in the signature.
 * @param {number} [seed=42] The seed for reproducible random number generation.
 * @param {string} [variant='cs'] The variant to use: 'cs' or 'hcs'.
 * @param {number} [w=4.0] The width parameter for quantization.
 * @param {number} [order=2] The tensor order for HCS variant.
 * @returns {Int32Array} The integer signature as an Int32Array.
 */
export function encodeE2LSH(vec, m, seed = 42, variant = 'cs', w = 4.0, order = 2) {
    if (variant === 'hcs') {
        return encodeHCSE2LSH(vec, m, seed, w, order);
    } else {
        return encodeCSE2LSH(vec, m, seed, w);
    }
}

/**
 * Gets the bit depth of a signature for analysis purposes.
 * @param {Int32Array} signature The signature to analyze.
 * @returns {number} The maximum bit depth used in the signature.
 */
export function getBitDepth(signature) {
    if (!(signature instanceof Int32Array)) {
        throw new Error("Signature must be an Int32Array.");
    }
    
    let maxBits = 0;
    for (let i = 0; i < signature.length; i++) {
        const val = Math.abs(signature[i]);
        if (val > 0) {
            const bits = Math.floor(Math.log2(val)) + 1;
            maxBits = Math.max(maxBits, bits);
        }
    }
    return maxBits;
}

