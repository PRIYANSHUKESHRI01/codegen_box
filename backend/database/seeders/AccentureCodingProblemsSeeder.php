<?php

namespace Database\Seeders;

use App\Models\Problem;
use Illuminate\Database\Seeder;

/**
 * Seeds all 9 authentic Accenture Campus Drive Coding Assessment PYQs as real, runnable AptRun `Problem`
 * rows with sample + hidden test cases so students can solve and submit them directly inside the AptRun
 * code editor (in both regular and proctored practice modes).
 */
class AccentureCodingProblemsSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->problems() as $spec) {
            $testCases = $spec['test_cases'];
            unset($spec['test_cases']);

            $problem = Problem::updateOrCreate(
                ['slug' => $spec['slug']],
                [
                    ...$spec,
                    'problem_type' => Problem::TYPE_CODING,
                    'is_public' => true,
                    'created_by_college_id' => null,
                ]
            );

            $problem->testCases()->delete();
            foreach ($testCases as $index => $testCase) {
                $problem->testCases()->create([...$testCase, 'display_order' => $index]);
            }
        }
    }

    /** @return list<array<string, mixed>> */
    private function problems(): array
    {
        return [
            [
                'slug' => 'accenture-operations-on-binary-string',
                'title' => 'Operations on Binary String',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['String', 'Bit Manipulation', 'Simulation'],
                'companies' => ['Accenture'],
                'description' => "The binary string `str` consists of digits `'0'` and `'1'` interleaved with uppercase operator letters:\n- `'A'` denotes the bitwise **AND** operation.\n- `'B'` denotes the bitwise **OR** operation.\n- `'C'` denotes the bitwise **XOR** operation.\n\nEvaluation is performed strictly from left to right (no operator precedence). Given the string `str`, calculate and return the final binary result (`0` or `1`). If `str` is empty, return `-1`.",
                'function_name' => 'operationsBinaryString',
                'params' => [
                    ['name' => 'str', 'type' => 'string'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= str.length <= 10^4',
                    'When non-empty, str has odd length with binary digits at even indices and A/B/C at odd indices.',
                ],
                'hints' => [
                    'Start by initializing your running result to the integer value of `str[0]`.',
                    'Step through the string two characters at a time (`i = 1, 3, 5, ...`): read the operator `str[i]` and the next bit `str[i + 1]`.',
                ],
                'acceptance_rate' => 74.20,
                'total_submissions' => 18420,
                'display_order' => 901,
                'test_cases' => [
                    ['inputs' => ['str' => '1C0C1C1A0B1'], 'expected_output' => 1, 'explanation' => '1^0=1, 1^1=0, 0^1=1, 1&0=0, 0|1=1.', 'is_sample' => true],
                    ['inputs' => ['str' => '0C1A1B1C1C1B0A0'], 'expected_output' => 0, 'explanation' => 'Sequential left-to-right bitwise evaluation yields 0.', 'is_sample' => true],
                    ['inputs' => ['str' => ''], 'expected_output' => -1, 'explanation' => 'Empty string returns -1.', 'is_sample' => true],
                    ['inputs' => ['str' => '1A1A0'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '0B0C1'], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '1'], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '0'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '1B0A1C0'], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-move-hyphens-to-front',
                'title' => 'Move Hyphens to Front',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['String', 'Two Pointers'],
                'companies' => ['Accenture'],
                'description' => "Given a string `str` containing alphabetic characters and hyphens (`'-'`), move all hyphens to the beginning of the string while preserving the original relative order of all non-hyphen characters.\n\nReturn the resulting string.",
                'function_name' => 'moveHyphensToFront',
                'params' => [
                    ['name' => 'str', 'type' => 'string'],
                ],
                'return_type' => 'string',
                'constraints' => [
                    '0 <= str.length <= 10^5',
                ],
                'hints' => [
                    'Count how many `\'-\'` characters appear in `str`, and collect all other characters in order.',
                    'Concatenate `count` hyphens followed by the collected characters.',
                ],
                'acceptance_rate' => 79.50,
                'total_submissions' => 16210,
                'display_order' => 902,
                'test_cases' => [
                    ['inputs' => ['str' => 'FacePrep-Accenture-Drive'], 'expected_output' => '--FacePrepAccentureDrive', 'explanation' => 'Both hyphens move to the front while preserving character order.', 'is_sample' => true],
                    ['inputs' => ['str' => 'Code-Run-Debug-Test'], 'expected_output' => '---CodeRunDebugTest', 'explanation' => 'All 3 hyphens are placed at the start.', 'is_sample' => true],
                    ['inputs' => ['str' => 'Accenture'], 'expected_output' => 'Accenture', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '---'], 'expected_output' => '---', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'a-b-c-'], 'expected_output' => '---abc', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => ''], 'expected_output' => '', 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-difference-of-sums',
                'title' => 'Difference of Sums',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['Math', 'Arithmetic'],
                'companies' => ['Accenture'],
                'description' => "Accept two positive integers `n` and `m`. Calculate and return the difference `(sum1 - sum2)` where:\n- `sum1` is the sum of all integers from `1` to `m` (inclusive) that are **not** divisible by `n`.\n- `sum2` is the sum of all integers from `1` to `m` (inclusive) that **are** divisible by `n`.",
                'function_name' => 'differenceOfSums',
                'params' => [
                    ['name' => 'n', 'type' => 'integer'],
                    ['name' => 'm', 'type' => 'integer'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '1 <= n <= 10^4',
                    '1 <= m <= 10^4',
                ],
                'hints' => [
                    'Total sum from 1 to `m` is `m * (m + 1) / 2`.',
                    'If `k = floor(m / n)`, then `sum2 = n * k * (k + 1) / 2`, and `sum1 = total - sum2`.',
                ],
                'acceptance_rate' => 81.40,
                'total_submissions' => 19540,
                'display_order' => 903,
                'test_cases' => [
                    ['inputs' => ['n' => 4, 'm' => 20], 'expected_output' => 90, 'explanation' => 'sum2 = 4+8+12+16+20 = 60, total = 210, sum1 = 150, result = 150 - 60 = 90.', 'is_sample' => true],
                    ['inputs' => ['n' => 3, 'm' => 10], 'expected_output' => 19, 'explanation' => 'sum2 = 3+6+9 = 18, sum1 = 37, result = 19.', 'is_sample' => true],
                    ['inputs' => ['n' => 5, 'm' => 5], 'expected_output' => 5, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 10, 'm' => 5], 'expected_output' => 15, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 2, 'm' => 100], 'expected_output' => -50, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 1, 'm' => 10], 'expected_output' => -55, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-rat-count-house',
                'title' => 'Rat Count House',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['Array', 'Greedy', 'Prefix Sum'],
                'companies' => ['Accenture'],
                'description' => "You are given:\n- `r`: the number of rats.\n- `unit`: the amount of food each rat consumes.\n- `arr`: an array of positive integers representing the food units available in each house from left to right.\n\nReturn the minimum number of houses needed (starting from index `0`) to feed all `r` rats.\n- Return `0` if `arr` is empty.\n- Return `-1` if the total food across all houses is insufficient.",
                'function_name' => 'ratCountHouse',
                'params' => [
                    ['name' => 'r', 'type' => 'integer'],
                    ['name' => 'unit', 'type' => 'integer'],
                    ['name' => 'arr', 'type' => 'integer[]'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= arr.length <= 10^4',
                    '1 <= r, unit <= 10^4',
                ],
                'hints' => [
                    'Total food required is `r * unit`.',
                    'Accumulate `arr[i]` from index 0 and return `i + 1` as soon as the running sum reaches `r * unit`.',
                ],
                'acceptance_rate' => 76.80,
                'total_submissions' => 21300,
                'display_order' => 904,
                'test_cases' => [
                    ['inputs' => ['r' => 7, 'unit' => 2, 'arr' => [2, 8, 3, 5, 7, 4, 1, 2]], 'expected_output' => 4, 'explanation' => 'Total needed = 14. 2 + 8 + 3 + 5 = 18 >= 14, so 4 houses.', 'is_sample' => true],
                    ['inputs' => ['r' => 5, 'unit' => 3, 'arr' => []], 'expected_output' => 0, 'explanation' => 'Empty array returns 0.', 'is_sample' => true],
                    ['inputs' => ['r' => 10, 'unit' => 5, 'arr' => [10, 10, 10]], 'expected_output' => -1, 'explanation' => 'Total food 30 < 50 required.', 'is_sample' => true],
                    ['inputs' => ['r' => 1, 'unit' => 5, 'arr' => [5, 1]], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['r' => 3, 'unit' => 4, 'arr' => [1, 2, 3, 4, 5]], 'expected_output' => 5, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['r' => 4, 'unit' => 2, 'arr' => [8]], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-product-of-smallest-pair',
                'title' => 'Product of Smallest Pair',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['Array', 'Sorting'],
                'companies' => ['Accenture'],
                'description' => "Given an integer `sum` and an integer array `arr`, find the two smallest elements in `arr`.\n\n- If `arr.length < 2`, return `-1`.\n- If the sum of the two smallest elements is strictly less than `sum`, return their product.\n- Otherwise, return `0`.",
                'function_name' => 'productSmallestPair',
                'params' => [
                    ['name' => 'sum', 'type' => 'integer'],
                    ['name' => 'arr', 'type' => 'integer[]'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= arr.length <= 10^4',
                    '1 <= arr[i] <= 10^4',
                ],
                'hints' => [
                    'You can track the first minimum and second minimum in a single O(n) pass without sorting.',
                    'Be careful to check `firstMin + secondMin < sum` (strictly less than).',
                ],
                'acceptance_rate' => 75.30,
                'total_submissions' => 15800,
                'display_order' => 905,
                'test_cases' => [
                    ['inputs' => ['sum' => 9, 'arr' => [5, 2, 4, 3, 9, 7, 1]], 'expected_output' => 2, 'explanation' => 'Smallest two are 1 and 2; 1 + 2 = 3 < 9, so return 1 * 2 = 2.', 'is_sample' => true],
                    ['inputs' => ['sum' => 4, 'arr' => [5, 2, 4, 3, 9]], 'expected_output' => 0, 'explanation' => 'Smallest two are 2 and 3; 2 + 3 = 5 >= 4, so return 0.', 'is_sample' => true],
                    ['inputs' => ['sum' => 10, 'arr' => [5]], 'expected_output' => -1, 'explanation' => 'Fewer than 2 elements returns -1.', 'is_sample' => true],
                    ['inputs' => ['sum' => 6, 'arr' => [2, 3, 8, 9]], 'expected_output' => 6, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['sum' => 5, 'arr' => [2, 3, 8]], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['sum' => 100, 'arr' => [4, 4, 9]], 'expected_output' => 16, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-password-validator',
                'title' => 'Password Validator',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['String', 'Validation'],
                'companies' => ['Accenture'],
                'description' => "Validate a password string `str` according to Accenture's security rules:\n1. Length must be at least `4` characters.\n2. Must contain at least one numeric digit (`'0'`–`'9'`).\n3. Must contain at least one uppercase letter (`'A'`–`'Z'`).\n4. Must **not** contain any space (`' '`) or slash (`'/'`).\n5. The starting character (`str[0]`) must **not** be a numeric digit.\n\nReturn `1` if the password is valid, and `0` otherwise.",
                'function_name' => 'checkPassword',
                'params' => [
                    ['name' => 'str', 'type' => 'string'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= str.length <= 10^3',
                ],
                'hints' => [
                    'Fail fast if length < 4 or if `str[0]` is a digit.',
                    'Scan once tracking `hasDigit` and `hasUpper`, returning `0` immediately on space or `/`.',
                ],
                'acceptance_rate' => 77.90,
                'total_submissions' => 17650,
                'display_order' => 906,
                'test_cases' => [
                    ['inputs' => ['str' => 'aA1_67'], 'expected_output' => 1, 'explanation' => 'Meets all 5 password criteria.', 'is_sample' => true],
                    ['inputs' => ['str' => 'a987 abC012'], 'expected_output' => 0, 'explanation' => 'Contains a whitespace character.', 'is_sample' => true],
                    ['inputs' => ['str' => '1aA_67'], 'expected_output' => 0, 'explanation' => 'Starts with a numeric digit.', 'is_sample' => true],
                    ['inputs' => ['str' => 'aB/12'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'Ab1'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'Abcd1'], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'abcdef12'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'ABCDEF'], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-large-small-sum',
                'title' => 'Large Small Sum',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['Array', 'Sorting'],
                'companies' => ['Accenture'],
                'description' => "Given an integer array `arr`, compute and return the sum of:\n- The **second largest** element among **even-indexed** positions (`0, 2, 4, ...`).\n- The **second smallest** element among **odd-indexed** positions (`1, 3, 5, ...`).\n\nRules:\n- Return `0` if `arr.length <= 3`.\n- Assume 0-based indexing.",
                'function_name' => 'largeSmallSum',
                'params' => [
                    ['name' => 'arr', 'type' => 'integer[]'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= arr.length <= 10^4',
                    '-10^5 <= arr[i] <= 10^5',
                ],
                'hints' => [
                    'Separate elements at even indices and odd indices into two lists (or track top-2 / bottom-2 directly).',
                    'When `arr.length <= 3`, there are fewer than 2 odd-indexed elements, so return `0`.',
                ],
                'acceptance_rate' => 68.50,
                'total_submissions' => 14900,
                'display_order' => 907,
                'test_cases' => [
                    ['inputs' => ['arr' => [3, 2, 1, 7, 5, 4]], 'expected_output' => 7, 'explanation' => 'Even indices [3,1,5] -> 2nd largest is 3. Odd indices [2,7,4] -> 2nd smallest is 4. Sum = 3+4 = 7.', 'is_sample' => true],
                    ['inputs' => ['arr' => [1, 8, 0, 2, 3, 5, 6]], 'expected_output' => 8, 'explanation' => 'Even [1,0,3,6] -> 2nd largest is 3. Odd [8,2,5] -> 2nd smallest is 5. Sum = 8.', 'is_sample' => true],
                    ['inputs' => ['arr' => [1, 2, 3]], 'expected_output' => 0, 'explanation' => 'Length <= 3 returns 0.', 'is_sample' => true],
                    ['inputs' => ['arr' => [10, 20, 30, 40]], 'expected_output' => 50, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['arr' => [5, 5, 5, 5, 5]], 'expected_output' => 10, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['arr' => [9, 1, 8, 2, 7, 3]], 'expected_output' => 10, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-replace-character-in-string',
                'title' => 'Replace Character in String',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['String', 'Simulation'],
                'companies' => ['Accenture'],
                'description' => "Given a string `str` and two single-character strings `ch1` and `ch2`, replace every occurrence of `ch1` with `ch2` and every occurrence of `ch2` with `ch1` simultaneously in `str`, and return the resulting string.",
                'function_name' => 'replaceCharacter',
                'params' => [
                    ['name' => 'str', 'type' => 'string'],
                    ['name' => 'ch1', 'type' => 'string'],
                    ['name' => 'ch2', 'type' => 'string'],
                ],
                'return_type' => 'string',
                'constraints' => [
                    '0 <= str.length <= 10^5',
                    'ch1.length == 1 and ch2.length == 1',
                ],
                'hints' => [
                    'Do not call `replace(ch1, ch2)` followed by `replace(ch2, ch1)` — that would overwrite your first replacement!',
                    'Iterate character-by-character: if `c == ch1[0]` output `ch2[0]`, else if `c == ch2[0]` output `ch1[0]`, else keep `c`.',
                ],
                'acceptance_rate' => 83.10,
                'total_submissions' => 13450,
                'display_order' => 908,
                'test_cases' => [
                    ['inputs' => ['str' => 'apples', 'ch1' => 'a', 'ch2' => 'p'], 'expected_output' => 'paales', 'explanation' => "'a' becomes 'p' and each 'p' becomes 'a'.", 'is_sample' => true],
                    ['inputs' => ['str' => 'banana', 'ch1' => 'a', 'ch2' => 'n'], 'expected_output' => 'bnanan', 'explanation' => "'a' and 'n' are swapped at every position.", 'is_sample' => true],
                    ['inputs' => ['str' => 'hello', 'ch1' => 'x', 'ch2' => 'y'], 'expected_output' => 'hello', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'aabb', 'ch1' => 'a', 'ch2' => 'b'], 'expected_output' => 'bbaa', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => 'accenture', 'ch1' => 'c', 'ch2' => 'c'], 'expected_output' => 'accenture', 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['str' => '', 'ch1' => 'a', 'ch2' => 'b'], 'expected_output' => '', 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-automorphic-number-check',
                'title' => 'Automorphic Number Check',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['Math', 'Number Theory'],
                'companies' => ['Accenture'],
                'description' => "An **automorphic number** is a non-negative integer whose square ends with the digits of the number itself.\n- `25` is automorphic because `25^2 = 625` (ends with `25`).\n- `76` is automorphic because `76^2 = 5776` (ends with `76`).\n- `7` is **not** automorphic because `7^2 = 49`.\n\nGiven an integer `n`, return `1` if `n` is automorphic, and `0` otherwise.",
                'function_name' => 'isAutomorphic',
                'params' => [
                    ['name' => 'n', 'type' => 'integer'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '-10^4 <= n <= 10^4',
                ],
                'hints' => [
                    'Negative numbers are not automorphic — return `0` when `n < 0`.',
                    'Compute `mod = 10^d` where `d` is the number of digits in `n` (with `mod = 10` for `n = 0`), then check `(n * n) % mod == n`.',
                ],
                'acceptance_rate' => 80.60,
                'total_submissions' => 14120,
                'display_order' => 909,
                'test_cases' => [
                    ['inputs' => ['n' => 25], 'expected_output' => 1, 'explanation' => '25^2 = 625 ends with 25.', 'is_sample' => true],
                    ['inputs' => ['n' => 76], 'expected_output' => 1, 'explanation' => '76^2 = 5776 ends with 76.', 'is_sample' => true],
                    ['inputs' => ['n' => 7], 'expected_output' => 0, 'explanation' => '7^2 = 49 does not end with 7.', 'is_sample' => true],
                    ['inputs' => ['n' => 5], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 6], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 1], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 376], 'expected_output' => 1, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => 12], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['n' => -25], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                ],
            ],
            [
                'slug' => 'accenture-number-of-carries',
                'title' => 'Number of Carries',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['Math', 'Simulation'],
                'companies' => ['Accenture'],
                'description' => "A **carry** is a digit transferred to the next higher place value column when adding two numbers digit by digit from right to left (`d1 + d2 + carry >= 10`).\n\nGiven two non-negative integers `num1` and `num2`, calculate and return the total number of carries generated while adding `num1` and `num2`.\n\n**Example:**\n- `num1 = 451, num2 = 349`\n- Units: `1 + 9 = 10` -> carry 1 (count = 1)\n- Tens: `5 + 4 + 1 = 10` -> carry 1 (count = 2)\n- Hundreds: `4 + 3 + 1 = 8` -> carry 0\n- Total carries returned = `2`.",
                'function_name' => 'numberOfCarries',
                'params' => [
                    ['name' => 'num1', 'type' => 'integer'],
                    ['name' => 'num2', 'type' => 'integer'],
                ],
                'return_type' => 'integer',
                'constraints' => [
                    '0 <= num1, num2 <= 10^9',
                ],
                'hints' => [
                    'Maintain `carry = 0` and loop while `num1 > 0 || num2 > 0`.',
                    'Extract least significant digits `(num1 % 10)` and `(num2 % 10)`, sum with `carry`, and increment `carryCount` whenever `(sum >= 10)`.',
                ],
                'acceptance_rate' => 78.40,
                'total_submissions' => 15280,
                'display_order' => 910,
                'test_cases' => [
                    ['inputs' => ['num1' => 451, 'num2' => 349], 'expected_output' => 2, 'explanation' => 'Units (1+9) and Tens (5+4+1) both produce carries.', 'is_sample' => true],
                    ['inputs' => ['num1' => 23, 'num2' => 563], 'expected_output' => 0, 'explanation' => 'No digit pair sums to 10 or more.', 'is_sample' => true],
                    ['inputs' => ['num1' => 999, 'num2' => 1], 'expected_output' => 3, 'explanation' => 'Ripple carry across all 3 digits.', 'is_sample' => true],
                    ['inputs' => ['num1' => 0, 'num2' => 0], 'expected_output' => 0, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['num1' => 888, 'num2' => 777], 'expected_output' => 3, 'explanation' => null, 'is_sample' => false],
                    ['inputs' => ['num1' => 19, 'num2' => 81], 'expected_output' => 2, 'explanation' => null, 'is_sample' => false],
                ],
            ],
        ];
    }
}
