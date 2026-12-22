<?php

namespace Database\Seeders;

use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\Submission;
use App\Services\Sql\SqlExecutionService;
use App\Services\Sql\SqlJudgeService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

class SqlProblemsSeeder extends Seeder
{
    public function run(): void
    {
        $nextDisplayOrder = (int) (Problem::where('problem_type', '!=', Problem::TYPE_SQL)->max('display_order') ?? 0);
        $this->seedDefinitions(self::definitions(), $nextDisplayOrder);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function definitions(): array
    {
        $instance = new self();
        $extraCases = require __DIR__.'/data/sql_bank_extra_cases_b1.php';

        return array_map(static function (array $def) use ($extraCases): array {
            if (isset($extraCases[$def['slug']])) {
                $def['cases'] = array_merge($def['cases'], $extraCases[$def['slug']]);
            }

            return $def;
        }, $instance->problemDefinitions());
    }

    /**
     * Upsert, hydrate sample table snapshots, and judge-verify a list of SQL problems.
     *
     * @param  list<array<string, mixed>>  $definitions
     */
    public function seedDefinitions(array $definitions, ?int $baseDisplayOrder = null): void
    {
        $sqlExec = app(SqlExecutionService::class);
        $sqlJudge = app(SqlJudgeService::class);
        $nextDisplayOrder = $baseDisplayOrder ?? (int) (Problem::max('display_order') ?? 0);
        $hasIsPublic = Schema::hasColumn('problems', 'is_public');
        $hasCollegeOwner = Schema::hasColumn('problems', 'created_by_college_id');

        foreach ($definitions as $offset => $def) {
            $problem = Problem::where('slug', $def['slug'])->first();

            $payload = [
                'title' => $def['title'],
                'difficulty' => $def['difficulty'],
                'problem_type' => Problem::TYPE_SQL,
                'tags' => $def['tags'],
                'companies' => $def['companies'],
                'description' => $def['description'],
                'sql_schema' => trim($def['schema']),
                'sql_dialect' => 'sqlite',
                'sql_starter_query' => trim($def['starter'])."\n",
                'sql_order_sensitive' => (bool) ($def['order_sensitive'] ?? false),
                'function_name' => null,
                'params' => null,
                'return_type' => null,
                'comparison_mode' => Problem::COMPARISON_EXACT,
                'comparison_epsilon' => null,
                'constraints' => $def['constraints'],
                'hints' => $def['hints'],
                'acceptance_rate' => $def['acceptance_rate'],
                'total_submissions' => 0,
            ];

            if ($hasIsPublic) {
                $payload['is_public'] = true;
            }
            if ($hasCollegeOwner) {
                $payload['created_by_college_id'] = null;
            }

            if ($problem) {
                $problem->fill($payload);
                $problem->save();
            } else {
                $problem = Problem::create($payload + [
                    'slug' => $def['slug'],
                    'display_order' => $nextDisplayOrder + $offset + 1,
                ]);
            }

            $problem->testCases()->delete();

            foreach ($def['cases'] as $idx => $case) {
                $seedSql = trim($case['seed']);
                $isSample = array_key_exists('is_sample', $case)
                    ? (bool) $case['is_sample']
                    : $idx < (count($def['cases']) >= 10 ? 3 : 2);

                // Build clean structured table snapshot + compute ground-truth expected output directly from verified reference SQL.
                $inspection = $sqlExec->runPlayground($def['schema']."\n".$seedSql, '');
                if (! $inspection['ok']) {
                    throw new RuntimeException("SQL seed inspection failed for {$def['slug']} case {$idx}: {$inspection['error']}");
                }

                $tablesMeta = array_map(static fn (array $t) => [
                    'name' => $t['name'],
                    'columns' => array_map(static fn (array $c) => "{$c['name']} {$c['type']}", $t['columns']),
                    'rows' => $t['sample_rows'],
                    'total_rows' => $t['row_count'],
                ], $inspection['tables']);

                $expected = $case['expected'] ?? null;
                if ($expected === null) {
                    $refRun = $sqlExec->runJudgeQuery($def['schema'], $seedSql, $def['reference_sql']);
                    if (! $refRun['ok']) {
                        throw new RuntimeException("SQL reference query failed for {$def['slug']} case {$idx}: {$refRun['error']}");
                    }
                    $expected = [
                        'columns' => $refRun['columns'],
                        'rows' => $refRun['rows'],
                    ];
                }

                $problem->testCases()->create([
                    'inputs' => [
                        'seed_sql' => $seedSql,
                        'tables' => $tablesMeta,
                    ],
                    'expected_output' => $expected,
                    'explanation' => $case['explanation'] ?? null,
                    'is_sample' => $isSample,
                    'display_order' => $idx,
                ]);
            }

            // Self-verify reference SQL passes all test cases through the real judge pipeline.
            $verdict = $sqlJudge->judge($problem->fresh(), $def['reference_sql'], $problem->testCases()->get());
            if ($verdict['submissionStatus'] !== Submission::STATUS_ACCEPTED) {
                throw new RuntimeException("Reference SQL verification failed for {$def['slug']}: ".json_encode($verdict['body']));
            }
        }

        Problem::flushCatalogCache();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function problemDefinitions(): array
    {
        return [
            // =========================================================================
            // EASY (8)
            // =========================================================================
            [
                'slug' => 'sql-combine-two-tables',
                'title' => 'Combine Two Tables',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'Joins', 'LEFT JOIN'],
                'companies' => ['Google', 'Amazon', 'Microsoft'],
                'acceptance_rate' => 76.40,
                'description' => "Write a SQL query to report the first name, last name, city, and state of each person in the `Person` table.\n\nIf the address of a `personId` is not present in the `Address` table, report `NULL` instead.\n\nReturn the result columns as `firstName`, `lastName`, `city`, `state` in any order.",
                'constraints' => ['Every personId in Person is unique.', 'Not all persons have a matching row in Address.'],
                'hints' => ['An INNER JOIN drops people without an address. Use a LEFT JOIN starting from Person.', 'Join on Person.personId = Address.personId.'],
                'schema' => "CREATE TABLE Person (personId INT PRIMARY KEY, lastName TEXT, firstName TEXT);\nCREATE TABLE Address (addressId INT PRIMARY KEY, personId INT, city TEXT, state TEXT);",
                'starter' => "-- Report firstName, lastName, city, state for every person\nSELECT ",
                'reference_sql' => 'SELECT p.firstName, p.lastName, a.city, a.state FROM Person p LEFT JOIN Address a ON p.personId = a.personId',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'Wang', 'Allen'), (2, 'Alice', 'Bob');\nINSERT INTO Address VALUES (1, 2, 'New York City', 'New York'), (2, 3, 'Leetcode', 'California');",
                        'explanation' => 'Person 1 has no row in Address so city/state are NULL; Person 2 matches addressId 1.',
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (10, 'Rao', 'Aarav'), (11, 'Iyer', 'Diya');\nINSERT INTO Address VALUES (5, 10, 'Bengaluru', 'KA');",
                        'explanation' => 'Diya has no address record, so city and state return NULL.',
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'Shah', 'Meera');",
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'K', 'Avi'), (2, 'M', 'Tara');\nINSERT INTO Address VALUES (1, 1, 'Pune', 'MH'), (2, 2, 'Noida', 'UP');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-second-highest-salary',
                'title' => 'Second Highest Salary',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'Aggregation', 'Subqueries'],
                'companies' => ['Amazon', 'Adobe', 'Infosys', 'TCS'],
                'acceptance_rate' => 44.20,
                'description' => "Write a SQL query to find the second highest distinct salary from the `Employee` table.\n\nIf there is no second highest salary (e.g. only 1 row or all salaries are identical), the query MUST return a single row with `NULL`.\n\nReturn a single column named `SecondHighestSalary`.",
                'constraints' => ['Return exactly 1 row.', 'Column name must be SecondHighestSalary.', 'If fewer than two distinct salaries exist, return NULL.'],
                'hints' => ['Wrapping a subquery or using MAX(salary) WHERE salary < (SELECT MAX(salary) FROM Employee) automatically returns NULL when empty!', 'Avoid bare LIMIT 1 OFFSET 1 without an outer SELECT (...), because an empty subquery returns 0 rows instead of NULL.'],
                'schema' => 'CREATE TABLE Employee (id INT PRIMARY KEY, salary INT);',
                'starter' => "-- Return SecondHighestSalary (or NULL if none exists)\nSELECT ",
                'reference_sql' => 'SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee)',
                'cases' => [
                    [
                        'seed' => 'INSERT INTO Employee VALUES (1, 100), (2, 200), (3, 300);',
                        'explanation' => 'Distinct salaries are 300, 200, 100. The second highest is 200.',
                    ],
                    [
                        'seed' => 'INSERT INTO Employee VALUES (1, 100);',
                        'explanation' => 'Only one employee exists, so SecondHighestSalary must be NULL.',
                    ],
                    [
                        'seed' => 'INSERT INTO Employee VALUES (1, 500), (2, 500), (3, 500);',
                    ],
                    [
                        'seed' => 'INSERT INTO Employee VALUES (1, 90000), (2, 90000), (3, 75000), (4, 60000);',
                    ],
                ],
            ],
            [
                'slug' => 'sql-employees-earning-more-than-managers',
                'title' => 'Employees Earning More Than Their Managers',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'Self Join'],
                'companies' => ['Meta', 'Uber', 'Wipro'],
                'acceptance_rate' => 71.10,
                'description' => "Write a SQL query to find the employees who earn strictly more than their managers.\n\nReturn the single column `Employee` containing employee names in any order.",
                'constraints' => ['managerId references Employee.id and can be NULL for top-level managers.'],
                'hints' => ['Join Employee against itself: Employee e JOIN Employee m ON e.managerId = m.id.', 'Filter with WHERE e.salary > m.salary.'],
                'schema' => 'CREATE TABLE Employee (id INT PRIMARY KEY, name TEXT, salary INT, managerId INT);',
                'starter' => "-- Return Employee column\nSELECT ",
                'reference_sql' => 'SELECT e.name AS Employee FROM Employee e JOIN Employee m ON e.managerId = m.id WHERE e.salary > m.salary',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Employee VALUES (1, 'Joe', 70000, 3), (2, 'Henry', 80000, 4), (3, 'Sam', 60000, NULL), (4, 'Max', 90000, NULL);",
                        'explanation' => 'Joe (70000) earns more than manager Sam (60000).',
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1, 'Asha', 120000, 2), (2, 'Vikram', 110000, NULL), (3, 'Kiran', 95000, 1);",
                        'explanation' => 'Asha earns 120k while her manager Vikram earns 110k.',
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1, 'Boss', 200000, NULL), (2, 'Dev', 150000, 1);",
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1, 'Lead', 100000, NULL), (2, 'Equal', 100000, 1), (3, 'Higher', 100001, 1);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-duplicate-emails',
                'title' => 'Duplicate Emails',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'GROUP BY', 'HAVING'],
                'companies' => ['Amazon', 'Cognizant', 'Capgemini'],
                'acceptance_rate' => 72.80,
                'description' => "Write a SQL query to report all duplicate emails in the `Person` table.\n\nReturn a single column `Email` with each duplicated email appearing once.",
                'constraints' => ['Email is guaranteed to be non-null lowercase text.'],
                'hints' => ['Group rows by email and keep groups with COUNT(*) > 1.'],
                'schema' => 'CREATE TABLE Person (id INT PRIMARY KEY, email TEXT);',
                'starter' => "-- Return Email column\nSELECT ",
                'reference_sql' => 'SELECT email AS Email FROM Person GROUP BY email HAVING COUNT(*) > 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'a@b.com'), (2, 'c@d.com'), (3, 'a@b.com');",
                        'explanation' => 'a@b.com appears twice.',
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'x@y.in'), (2, 'x@y.in'), (3, 'z@y.in'), (4, 'z@y.in'), (5, 'unique@y.in');",
                        'explanation' => 'Both x@y.in and z@y.in appear multiple times.',
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'only@one.com'), (2, 'two@one.com');",
                    ],
                    [
                        'seed' => "INSERT INTO Person VALUES (1, 'dup@corp.io'), (2, 'dup@corp.io'), (3, 'dup@corp.io');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-customers-who-never-order',
                'title' => 'Customers Who Never Order',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'LEFT JOIN', 'NULL Check'],
                'companies' => ['Flipkart', 'Amazon', 'Paytm'],
                'acceptance_rate' => 69.50,
                'description' => "Write a SQL query to find all customers who never placed an order.\n\nReturn a single column `Customers` containing customer names in any order.",
                'constraints' => ['Customer names may repeat in Customers; match by Customers.id = Orders.customerId.'],
                'hints' => ['Use LEFT JOIN Orders ON Customers.id = Orders.customerId WHERE Orders.id IS NULL.'],
                'schema' => "CREATE TABLE Customers (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE Orders (id INT PRIMARY KEY, customerId INT);",
                'starter' => "-- Return Customers column\nSELECT ",
                'reference_sql' => 'SELECT c.name AS Customers FROM Customers c LEFT JOIN Orders o ON c.id = o.customerId WHERE o.id IS NULL',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Customers VALUES (1, 'Joe'), (2, 'Henry'), (3, 'Sam'), (4, 'Max');\nINSERT INTO Orders VALUES (1, 3), (2, 1);",
                        'explanation' => 'Henry and Max have no rows in Orders.',
                    ],
                    [
                        'seed' => "INSERT INTO Customers VALUES (1, 'Riya'), (2, 'Kabir');\nINSERT INTO Orders VALUES (10, 1), (11, 1);",
                        'explanation' => 'Kabir never ordered.',
                    ],
                    [
                        'seed' => "INSERT INTO Customers VALUES (1, 'Solo');",
                    ],
                    [
                        'seed' => "INSERT INTO Customers VALUES (1, 'Alice'), (2, 'Alice');\nINSERT INTO Orders VALUES (1, 1);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-big-countries',
                'title' => 'Big Countries',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'Filtering', 'WHERE'],
                'companies' => ['Google', 'Accenture'],
                'acceptance_rate' => 78.20,
                'description' => "A country is **big** if:\n1. It has an area of at least `3000000` (3 million km²), OR\n2. It has a population of at least `25000000` (25 million).\n\nReport `name`, `population`, and `area` of all big countries.",
                'constraints' => ['Thresholds are inclusive (>= 3000000 or >= 25000000).'],
                'hints' => ['Combine both conditions with OR in the WHERE clause.'],
                'schema' => 'CREATE TABLE World (name TEXT PRIMARY KEY, continent TEXT, area INT, population INT, gdp BIGINT);',
                'starter' => "-- Return name, population, area\nSELECT ",
                'reference_sql' => 'SELECT name, population, area FROM World WHERE area >= 3000000 OR population >= 25000000',
                'cases' => [
                    [
                        'seed' => "INSERT INTO World VALUES ('Afghanistan','Asia',652230,25500100,20343000000),('Albania','Europe',28748,2831741,12960000000),('Algeria','Africa',2381741,37100000,188681000000),('Andorra','Europe',468,78115,3712000000),('Angola','Africa',1246700,20609294,100990000000);",
                        'explanation' => 'Afghanistan and Algeria qualify via population >= 25,000,000.',
                    ],
                    [
                        'seed' => "INSERT INTO World VALUES ('India','Asia',3287263,1400000000,3700000000000),('Bhutan','Asia',38394,780000,2500000000);",
                        'explanation' => 'India meets both area and population thresholds.',
                    ],
                    [
                        'seed' => "INSERT INTO World VALUES ('Tiny','Europe',100,500,1000);",
                    ],
                    [
                        'seed' => "INSERT INTO World VALUES ('BoundaryArea','Asia',3000000,100,1000),('BoundaryPop','Asia',100,25000000,1000);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-recyclable-and-low-fat-products',
                'title' => 'Recyclable and Low Fat Products',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'Filtering'],
                'companies' => ['Meta', 'Amazon'],
                'acceptance_rate' => 89.40,
                'description' => "Find the IDs of products that are both low fat (`low_fats = 'Y'`) and recyclable (`recyclable = 'Y'`).\n\nReturn column `product_id`.",
                'constraints' => ["Values for low_fats and recyclable are 'Y' or 'N'."],
                'hints' => ["Use WHERE low_fats = 'Y' AND recyclable = 'Y'."],
                'schema' => 'CREATE TABLE Products (product_id INT PRIMARY KEY, low_fats TEXT, recyclable TEXT);',
                'starter' => "-- Return product_id\nSELECT ",
                'reference_sql' => "SELECT product_id FROM Products WHERE low_fats = 'Y' AND recyclable = 'Y'",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Products VALUES (0, 'Y', 'N'), (1, 'Y', 'Y'), (2, 'N', 'Y'), (3, 'Y', 'Y'), (4, 'N', 'N');",
                        'explanation' => 'Only product_id 1 and 3 have both Y flags.',
                    ],
                    [
                        'seed' => "INSERT INTO Products VALUES (10, 'N', 'N'), (11, 'Y', 'N');",
                        'explanation' => 'No products match both criteria.',
                    ],
                    [
                        'seed' => "INSERT INTO Products VALUES (7, 'Y', 'Y');",
                    ],
                    [
                        'seed' => "INSERT INTO Products VALUES (1, 'Y', 'Y'), (2, 'Y', 'Y'), (3, 'N', 'Y');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-top-travellers',
                'title' => 'Top Travellers',
                'difficulty' => Problem::DIFFICULTY_EASY,
                'tags' => ['SQL', 'LEFT JOIN', 'COALESCE', 'ORDER BY'],
                'companies' => ['Uber', 'Ola', 'Swiggy'],
                'acceptance_rate' => 60.10,
                'order_sensitive' => true,
                'description' => "Report the total distance travelled by each user.\n\nReturn `name` and `travelled_distance` ordered by `travelled_distance` **descending**; if two users travelled the same distance, order by `name` **ascending**.\n\nUsers with zero rides must still appear with `0` distance.",
                'constraints' => ['Order matters: distance DESC, then name ASC.', 'Use COALESCE(..., 0) for users without rides.'],
                'hints' => ['Use LEFT JOIN Rides ON Users.id = Rides.user_id.', 'Group by u.id, u.name (not just name, in case two users share a name!).'],
                'schema' => "CREATE TABLE Users (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE Rides (id INT PRIMARY KEY, user_id INT, distance INT);",
                'starter' => "-- Return name, travelled_distance ordered properly\nSELECT ",
                'reference_sql' => 'SELECT u.name, COALESCE(SUM(r.distance), 0) AS travelled_distance FROM Users u LEFT JOIN Rides r ON u.id = r.user_id GROUP BY u.id, u.name ORDER BY travelled_distance DESC, u.name ASC',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'Alice'),(2,'Bob'),(3,'Alex'),(4,'Donald'),(7,'Lee'),(13,'Jonathan'),(19,'Elvis');\nINSERT INTO Rides VALUES (1,1,120),(2,2,317),(3,3,222),(4,7,100),(5,13,312),(6,19,50),(7,7,120),(8,19,400),(9,7,230);",
                        'explanation' => 'Elvis 450, Lee 450 (Elvis < Lee alphabetically), Bob 317, Jonathan 312, Alex 222, Alice 120, Donald 0.',
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'Zara'),(2,'Ananya');\nINSERT INTO Rides VALUES (1,2,100);",
                        'explanation' => 'Ananya has 100, Zara has 0.',
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'Maya'),(2,'Maya');\nINSERT INTO Rides VALUES (1,1,50),(2,2,50);",
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'NoRides');",
                    ],
                ],
            ],

            // =========================================================================
            // MEDIUM (10)
            // =========================================================================
            [
                'slug' => 'sql-department-highest-salary',
                'title' => 'Department Highest Salary',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'Joins'],
                'companies' => ['Amazon', 'Microsoft', 'Flipkart'],
                'acceptance_rate' => 54.30,
                'description' => "Write a SQL query to find employees who earn the **highest salary** in each department.\n\nIf multiple employees tie for the top salary in a department, return all of them.\n\nReturn columns: `Department`, `Employee`, `Salary` in any order.",
                'constraints' => ['Every departmentId in Employee references a valid Department.id.'],
                'hints' => ['Use DENSE_RANK() OVER (PARTITION BY departmentId ORDER BY salary DESC) = 1 in a CTE.', 'Alternatively compare (departmentId, salary) against MAX(salary) grouped by departmentId.'],
                'schema' => "CREATE TABLE Department (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE Employee (id INT PRIMARY KEY, name TEXT, salary INT, departmentId INT);",
                'starter' => "-- Return Department, Employee, Salary\n",
                'reference_sql' => 'WITH ranked AS (SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary, DENSE_RANK() OVER (PARTITION BY e.departmentId ORDER BY e.salary DESC) AS rnk FROM Employee e JOIN Department d ON d.id = e.departmentId) SELECT Department, Employee, Salary FROM ranked WHERE rnk = 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'IT'),(2,'Sales');\nINSERT INTO Employee VALUES (1,'Joe',70000,1),(2,'Jim',90000,1),(3,'Henry',80000,2),(4,'Sam',60000,2),(5,'Max',90000,1);",
                        'explanation' => 'Max and Jim tie for 90000 in IT; Henry leads Sales with 80000.',
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'Ops'),(2,'HR');\nINSERT INTO Employee VALUES (1,'Neha',55000,2);",
                        'explanation' => 'Departments without employees have no top earner.',
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'Eng');\nINSERT INTO Employee VALUES (1,'A',100,1),(2,'B',100,1),(3,'C',100,1);",
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'R&D'),(2,'Legal');\nINSERT INTO Employee VALUES (1,'Rohan',150000,1),(2,'Isha',140000,1),(3,'Karan',130000,2);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-rank-scores',
                'title' => 'Rank Scores',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'DENSE_RANK'],
                'companies' => ['Google', 'Meta', 'Goldman Sachs'],
                'acceptance_rate' => 63.70,
                'order_sensitive' => true,
                'description' => "Rank all scores from highest to lowest without gaps between rank numbers (`DENSE_RANK`): ties receive the same rank, and the next distinct lower score receives `rank + 1`.\n\nReturn columns `score`, `rank` ordered by `score` descending.",
                'constraints' => ['Result must be ordered by score DESC.'],
                'hints' => ['Use DENSE_RANK() OVER (ORDER BY score DESC) AS rank.'],
                'schema' => 'CREATE TABLE Scores (id INT PRIMARY KEY, score DECIMAL(6, 2));',
                'starter' => "-- Return score, rank ordered by score DESC\nSELECT ",
                'reference_sql' => 'SELECT score, DENSE_RANK() OVER (ORDER BY score DESC) AS `rank` FROM Scores ORDER BY score DESC',
                'cases' => [
                    [
                        'seed' => 'INSERT INTO Scores VALUES (1,3.50),(2,3.65),(3,4.00),(4,3.85),(5,4.00),(6,3.65);',
                        'explanation' => 'Two 4.00s share rank 1, 3.85 gets rank 2, two 3.65s get rank 3, 3.50 gets rank 4.',
                    ],
                    [
                        'seed' => 'INSERT INTO Scores VALUES (1,10.0),(2,10.0);',
                        'explanation' => 'Identical scores share rank 1.',
                    ],
                    [
                        'seed' => 'INSERT INTO Scores VALUES (1,99.5);',
                    ],
                    [
                        'seed' => 'INSERT INTO Scores VALUES (1,1.0),(2,2.0),(3,3.0);',
                    ],
                ],
            ],
            [
                'slug' => 'sql-consecutive-numbers',
                'title' => 'Consecutive Numbers',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'LAG', 'LEAD'],
                'companies' => ['Meta', 'Uber', 'Adobe'],
                'acceptance_rate' => 48.90,
                'description' => "Find all numbers (`num`) that appear at least **three times consecutively** ordered by `id`.\n\nReturn a single column `ConsecutiveNums` with each qualifying number appearing once.",
                'constraints' => ['id increments by 1 per log entry.', 'Return distinct qualifying numbers only once.'],
                'hints' => ['Compare each row with LAG(num, 1) OVER (ORDER BY id) and LAG(num, 2) OVER (ORDER BY id).', 'Use DISTINCT num when the same number has 4+ consecutive entries or repeats later.'],
                'schema' => 'CREATE TABLE Logs (id INT PRIMARY KEY, num INT);',
                'starter' => "-- Return distinct ConsecutiveNums\n",
                'reference_sql' => 'WITH w AS (SELECT num, LAG(num, 1) OVER (ORDER BY id) AS p1, LAG(num, 2) OVER (ORDER BY id) AS p2 FROM Logs) SELECT DISTINCT num AS ConsecutiveNums FROM w WHERE num = p1 AND num = p2',
                'cases' => [
                    [
                        'seed' => 'INSERT INTO Logs VALUES (1,1),(2,1),(3,1),(4,2),(5,1),(6,2),(7,2);',
                        'explanation' => '1 appears consecutively at ids 1, 2, 3.',
                    ],
                    [
                        'seed' => 'INSERT INTO Logs VALUES (1,5),(2,5),(3,5),(4,5),(5,6),(6,6),(7,6);',
                        'explanation' => 'Both 5 (4 times) and 6 (3 times) qualify, each listed once.',
                    ],
                    [
                        'seed' => 'INSERT INTO Logs VALUES (1,1),(2,2),(3,1),(4,2);',
                    ],
                    [
                        'seed' => 'INSERT INTO Logs VALUES (1,9),(2,9);',
                    ],
                ],
            ],
            [
                'slug' => 'sql-managers-five-direct-reports',
                'title' => 'Managers with at Least 5 Direct Reports',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'GROUP BY', 'HAVING'],
                'companies' => ['Meta', 'Amazon', 'Bloomberg'],
                'acceptance_rate' => 52.60,
                'description' => "Find the names of all managers who have at least **five direct reports**.\n\nReturn column `name` in any order.",
                'constraints' => ['Handle managers who share the same name by grouping on manager ID.'],
                'hints' => ['Find managerId values with COUNT(*) >= 5, then join back to Employee on id.'],
                'schema' => 'CREATE TABLE Employee (id INT PRIMARY KEY, name TEXT, department TEXT, managerId INT);',
                'starter' => "-- Return name of qualifying managers\nSELECT ",
                'reference_sql' => 'SELECT m.name FROM Employee m JOIN (SELECT managerId FROM Employee WHERE managerId IS NOT NULL GROUP BY managerId HAVING COUNT(*) >= 5) r ON m.id = r.managerId',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Employee VALUES (101,'John','A',NULL),(102,'Dan','A',101),(103,'James','A',101),(104,'Amy','A',101),(105,'Anne','A',101),(106,'Ron','B',101);",
                        'explanation' => 'John (101) has 5 direct reports: 102, 103, 104, 105, 106.',
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'Priya','Eng',NULL),(2,'A','Eng',1),(3,'B','Eng',1),(4,'C','Eng',1),(5,'D','Eng',1);",
                        'explanation' => 'Priya only has 4 direct reports, so no managers qualify.',
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'Sam','A',NULL),(2,'Sam','B',NULL),(3,'x','A',1),(4,'y','A',1),(5,'z','A',1),(6,'w','A',1),(7,'v','A',1),(8,'u','B',2),(9,'t','B',2),(10,'s','B',2),(11,'r','B',2),(12,'q','B',2);",
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'Boss','A',NULL),(2,'a','A',1),(3,'b','A',1),(4,'c','A',1),(5,'d','A',1),(6,'e','A',1),(7,'f','A',1);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-customers-bought-all-products',
                'title' => 'Customers Who Bought All Products',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'GROUP BY', 'Relational Division'],
                'companies' => ['Amazon', 'Flipkart', 'Walmart'],
                'acceptance_rate' => 61.40,
                'description' => "Report the `customer_id`s from `Customer` that bought **every single product** listed in the `Product` table.\n\nNote that `Customer` may contain duplicate rows for the same `(customer_id, product_key)`.",
                'constraints' => ['Every product_key in Customer exists in Product.'],
                'hints' => ['Count DISTINCT product_key per customer and compare against (SELECT COUNT(*) FROM Product).'],
                'schema' => "CREATE TABLE Customer (customer_id INT, product_key INT);\nCREATE TABLE Product (product_key INT PRIMARY KEY);",
                'starter' => "-- Return customer_id\nSELECT ",
                'reference_sql' => 'SELECT customer_id FROM Customer GROUP BY customer_id HAVING COUNT(DISTINCT product_key) = (SELECT COUNT(*) FROM Product)',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Product VALUES (5),(6);\nINSERT INTO Customer VALUES (1,5),(2,6),(3,5),(3,6),(1,6);",
                        'explanation' => 'Customers 1 and 3 purchased both product 5 and 6.',
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (1),(2),(3);\nINSERT INTO Customer VALUES (10,1),(10,1),(10,2),(20,1),(20,2),(20,3);",
                        'explanation' => 'Customer 10 bought 3 rows but only 2 distinct products; Customer 20 bought all 3.',
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (1);\nINSERT INTO Customer VALUES (9,1),(9,1);",
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (1),(2);\nINSERT INTO Customer VALUES (5,1),(6,2);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-monthly-transactions-i',
                'title' => 'Monthly Transactions I',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'CASE WHEN', 'Dates', 'Aggregation'],
                'companies' => ['Razorpay', 'Paytm', 'Stripe', 'Visa'],
                'acceptance_rate' => 58.90,
                'description' => "For each month (`YYYY-MM`) and `country`, report:\n- `month`\n- `country`\n- `trans_count`: total number of transactions\n- `approved_count`: number of `'approved'` transactions\n- `trans_total_amount`: total transaction amount\n- `approved_total_amount`: total amount of `'approved'` transactions",
                'constraints' => ["state is either 'approved' or 'declined'.", 'country may be NULL.'],
                'hints' => ["Extract YYYY-MM using SUBSTR(trans_date, 1, 7) (or STRFTIME('%Y-%m', trans_date)).", 'Use SUM(CASE WHEN state = \'approved\' THEN 1 ELSE 0 END) and COALESCE/0 for amounts.'],
                'schema' => 'CREATE TABLE Transactions (id INT PRIMARY KEY, country TEXT, state TEXT, amount INT, trans_date TEXT);',
                'starter' => "-- Return month, country, trans_count, approved_count, trans_total_amount, approved_total_amount\nSELECT ",
                'reference_sql' => "SELECT SUBSTR(trans_date, 1, 7) AS month, country, COUNT(*) AS trans_count, SUM(CASE WHEN state = 'approved' THEN 1 ELSE 0 END) AS approved_count, SUM(amount) AS trans_total_amount, SUM(CASE WHEN state = 'approved' THEN amount ELSE 0 END) AS approved_total_amount FROM Transactions GROUP BY SUBSTR(trans_date, 1, 7), country",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Transactions VALUES (121,'US','approved',1000,'2018-12-18'),(122,'US','declined',2000,'2018-12-19'),(123,'US','approved',2000,'2019-01-01'),(124,'DE','approved',2000,'2019-01-07');",
                        'explanation' => 'Grouped cleanly by month (2018-12, 2019-01) and country.',
                    ],
                    [
                        'seed' => "INSERT INTO Transactions VALUES (1,'IN','declined',500,'2026-02-05'),(2,'IN','declined',300,'2026-02-10');",
                        'explanation' => 'Zero approved transactions must report 0 (not NULL) for approved_count and approved_total_amount.',
                    ],
                    [
                        'seed' => "INSERT INTO Transactions VALUES (1,NULL,'approved',750,'2026-03-01'),(2,NULL,'declined',250,'2026-03-02');",
                    ],
                    [
                        'seed' => "INSERT INTO Transactions VALUES (1,'UK','approved',1200,'2026-04-01');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-game-play-analysis-iv',
                'title' => 'Game Play Analysis IV',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Retention', 'Dates', 'CTE'],
                'companies' => ['Meta', 'Zynga', 'Google'],
                'acceptance_rate' => 41.20,
                'description' => "Report the **fraction** of players that logged in again on the day immediately following their very first login, rounded to **2 decimal places**.\n\nIn other words: count distinct players who logged in on `first_login + 1 day` divided by total distinct players.\n\nReturn a single column `fraction`.",
                'constraints' => ['(player_id, event_date) is unique.', 'Round to 2 decimal places (e.g. 0.33).'],
                'hints' => ['Compute MIN(event_date) per player_id first.', 'Check if there is a row where DATEDIFF(event_date, first_date) = 1 (or DATE(first_date, "+1 day") = event_date).'],
                'schema' => 'CREATE TABLE Activity (player_id INT, device_id INT, event_date TEXT, games_played INT, PRIMARY KEY (player_id, event_date));',
                'starter' => "-- Return fraction rounded to 2 decimals\n",
                'reference_sql' => "WITH firsts AS (SELECT player_id, MIN(event_date) AS first_date FROM Activity GROUP BY player_id) SELECT ROUND(1.0 * COUNT(a.player_id) / COUNT(f.player_id), 2) AS fraction FROM firsts f LEFT JOIN Activity a ON a.player_id = f.player_id AND DATEDIFF(a.event_date, f.first_date) = 1",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Activity VALUES (1,2,'2016-03-01',5),(1,2,'2016-03-02',6),(2,3,'2017-06-25',1),(3,1,'2016-03-02',0),(3,4,'2018-07-03',5);",
                        'explanation' => 'Only player 1 returned the day after first login (1 / 3 = 0.33).',
                    ],
                    [
                        'seed' => "INSERT INTO Activity VALUES (1,1,'2025-01-31',2),(1,1,'2025-02-01',3),(2,1,'2025-01-05',1),(2,1,'2025-01-07',1);",
                        'explanation' => 'Player 1 logged in Jan 31 and Feb 1 (day +1); Player 2 skipped a day -> 1/2 = 0.5.',
                    ],
                    [
                        'seed' => "INSERT INTO Activity VALUES (1,1,'2025-05-01',1),(2,1,'2025-05-01',1);",
                    ],
                    [
                        'seed' => "INSERT INTO Activity VALUES (1,1,'2025-05-01',1),(1,1,'2025-05-02',2),(2,1,'2025-05-10',1),(2,1,'2025-05-11',3);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-immediate-food-delivery-ii',
                'title' => 'Immediate Food Delivery II',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'Percentage'],
                'companies' => ['Swiggy', 'Zomato', 'DoorDash'],
                'acceptance_rate' => 54.80,
                'description' => "If a customer's preferred delivery date equals their `order_date`, the order is called **immediate**; otherwise **scheduled**.\n\nConsidering ONLY each customer's **first order** (earliest `order_date`), find the **percentage** of immediate first orders, rounded to **2 decimal places**.\n\nReturn column `immediate_percentage`.",
                'constraints' => ['Each customer has a unique earliest order_date.'],
                'hints' => ['Find MIN(order_date) per customer_id or use ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date ASC) = 1.'],
                'schema' => 'CREATE TABLE Delivery (delivery_id INT PRIMARY KEY, customer_id INT, order_date TEXT, customer_pref_delivery_date TEXT);',
                'starter' => "-- Return immediate_percentage rounded to 2 decimal places\n",
                'reference_sql' => 'WITH first_orders AS (SELECT order_date, customer_pref_delivery_date, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date ASC) AS rn FROM Delivery) SELECT ROUND(100.0 * AVG(CASE WHEN order_date = customer_pref_delivery_date THEN 1.0 ELSE 0.0 END), 2) AS immediate_percentage FROM first_orders WHERE rn = 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Delivery VALUES (1,1,'2019-08-01','2019-08-02'),(2,2,'2019-08-02','2019-08-02'),(3,1,'2019-08-11','2019-08-12'),(4,3,'2019-08-24','2019-08-24'),(5,3,'2019-08-21','2019-08-22'),(6,2,'2019-08-11','2019-08-13'),(7,4,'2019-08-09','2019-08-09');",
                        'explanation' => '4 customers; first orders for customers 2 and 4 are immediate -> 50.0.',
                    ],
                    [
                        'seed' => "INSERT INTO Delivery VALUES (1,1,'2025-01-01','2025-01-01'),(2,2,'2025-01-01','2025-01-02'),(3,3,'2025-01-01','2025-01-05');",
                    ],
                    [
                        'seed' => "INSERT INTO Delivery VALUES (1,1,'2025-03-10','2025-03-11'),(2,1,'2025-03-12','2025-03-12');",
                    ],
                    [
                        'seed' => "INSERT INTO Delivery VALUES (1,1,'2025-04-01','2025-04-01'),(2,2,'2025-04-02','2025-04-02');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-product-sales-analysis-iii',
                'title' => 'Product Sales Analysis III',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'GROUP BY'],
                'companies' => ['Amazon', 'Walmart', 'Target'],
                'acceptance_rate' => 47.30,
                'description' => "Select the `product_id`, `first_year`, `quantity`, and `price` for the **first year** every product was sold.\n\nIf a product had multiple sales entries in its first year, return all of them.",
                'constraints' => ['Output columns: product_id, first_year, quantity, price.'],
                'hints' => ['RANK() OVER (PARTITION BY product_id ORDER BY year ASC) = 1 preserves multiple sales in the same minimum year (unlike ROW_NUMBER!).'],
                'schema' => "CREATE TABLE Sales (sale_id INT, product_id INT, year INT, quantity INT, price INT, PRIMARY KEY (sale_id, year));\nCREATE TABLE Product (product_id INT PRIMARY KEY, product_name TEXT);",
                'starter' => "-- Return product_id, first_year, quantity, price\n",
                'reference_sql' => 'WITH ranked AS (SELECT product_id, year AS first_year, quantity, price, RANK() OVER (PARTITION BY product_id ORDER BY year ASC) AS rnk FROM Sales) SELECT product_id, first_year, quantity, price FROM ranked WHERE rnk = 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Product VALUES (100,'Nokia'),(200,'Apple'),(300,'Samsung');\nINSERT INTO Sales VALUES (1,100,2008,10,5000),(2,100,2009,12,5000),(7,200,2011,15,9000);",
                        'explanation' => 'Product 100 started in 2008; Product 200 started in 2011.',
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (10,'Laptop');\nINSERT INTO Sales VALUES (1,10,2024,2,1000),(2,10,2024,5,950),(3,10,2025,4,900);",
                        'explanation' => 'Both 2024 rows belong to first_year.',
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (5,'Watch');\nINSERT INTO Sales VALUES (9,5,2022,1,200);",
                    ],
                    [
                        'seed' => "INSERT INTO Product VALUES (1,'A'),(2,'B');\nINSERT INTO Sales VALUES (1,1,2021,3,10),(2,1,2020,1,12),(3,2,2023,7,20);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-capital-gain-loss',
                'title' => 'Capital Gain/Loss',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'CASE WHEN', 'Finance'],
                'companies' => ['Goldman Sachs', 'Zerodha', 'Morgan Stanley'],
                'acceptance_rate' => 83.10,
                'description' => "Each stock is bought (`'Buy'`) and later sold (`'Sell'`). Report the total capital gain/loss (`capital_gain_loss`) for each `stock_name`.\n\nReturn columns: `stock_name`, `capital_gain_loss`.",
                'constraints' => ['Every Buy has a matching subsequent Sell in the dataset.'],
                'hints' => ['Selling adds +price while buying costs -price: SUM(CASE WHEN operation = "Sell" THEN price ELSE -price END).'],
                'schema' => 'CREATE TABLE Stocks (stock_name TEXT, operation TEXT, operation_day INT, price INT, PRIMARY KEY (stock_name, operation_day));',
                'starter' => "-- Return stock_name, capital_gain_loss\nSELECT ",
                'reference_sql' => "SELECT stock_name, SUM(CASE WHEN operation = 'Sell' THEN price ELSE -price END) AS capital_gain_loss FROM Stocks GROUP BY stock_name",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Stocks VALUES ('Leetcode','Buy',1,1000),('Corona Masks','Buy',2,10),('Leetcode','Sell',5,9000),('Handbags','Buy',17,30000),('Corona Masks','Sell',3,1010),('Corona Masks','Buy',4,1000),('Corona Masks','Sell',5,500),('Corona Masks','Buy',6,1000),('Handbags','Sell',29,7000),('Corona Masks','Sell',10,10000);",
                        'explanation' => 'Leetcode: +8000, Handbags: -23000, Corona Masks: +9500.',
                    ],
                    [
                        'seed' => "INSERT INTO Stocks VALUES ('TCS','Buy',1,3500),('TCS','Sell',10,4100);",
                    ],
                    [
                        'seed' => "INSERT INTO Stocks VALUES ('INFY','Buy',1,1500),('INFY','Sell',2,1500);",
                    ],
                    [
                        'seed' => "INSERT INTO Stocks VALUES ('RELIANCE','Buy',1,2500),('RELIANCE','Sell',3,2800),('RELIANCE','Buy',5,2600),('RELIANCE','Sell',9,2400);",
                    ],
                ],
            ],

            // =========================================================================
            // HARD (7)
            // =========================================================================
            [
                'slug' => 'sql-department-top-three-salaries',
                'title' => 'Department Top Three Salaries',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Window Functions', 'DENSE_RANK'],
                'companies' => ['Google', 'Amazon', 'Microsoft', 'Apple'],
                'acceptance_rate' => 56.80,
                'description' => "A company's executives want to see who earns the most money in each department. A **high earner** in a department is an employee who has a salary in the **top three unique salaries** for that department.\n\nReturn `Department`, `Employee`, `Salary` in any order.",
                'constraints' => ['Unique salary ranks mean ties share the same rank (DENSE_RANK <= 3).'],
                'hints' => ['Use DENSE_RANK() OVER (PARTITION BY departmentId ORDER BY salary DESC) and keep rows with rank <= 3.'],
                'schema' => "CREATE TABLE Department (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE Employee (id INT PRIMARY KEY, name TEXT, salary INT, departmentId INT);",
                'starter' => "-- Return Department, Employee, Salary for top 3 unique salaries per department\n",
                'reference_sql' => 'WITH r AS (SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary, DENSE_RANK() OVER (PARTITION BY e.departmentId ORDER BY e.salary DESC) AS dr FROM Employee e JOIN Department d ON d.id = e.departmentId) SELECT Department, Employee, Salary FROM r WHERE dr <= 3',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'IT'),(2,'Sales');\nINSERT INTO Employee VALUES (1,'Joe',85000,1),(2,'Henry',80000,2),(3,'Sam',60000,2),(4,'Max',90000,1),(5,'Janet',69000,1),(6,'Randy',85000,1),(7,'Will',70000,1);",
                        'explanation' => 'IT unique top-3 salaries are 90k, 85k (Max, Joe, Randy), 70k (Will). Janet (69k) is rank 4.',
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'Data');\nINSERT INTO Employee VALUES (1,'A',100,1),(2,'B',100,1),(3,'C',90,1),(4,'D',80,1),(5,'E',70,1);",
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'Fin');\nINSERT INTO Employee VALUES (1,'Solo',50000,1);",
                    ],
                    [
                        'seed' => "INSERT INTO Department VALUES (1,'A'),(2,'B');\nINSERT INTO Employee VALUES (1,'e1',10,1),(2,'e2',20,1),(3,'e3',30,1),(4,'e4',40,1),(5,'e5',99,2);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-trips-and-users',
                'title' => 'Trips and Users',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Joins', 'CASE WHEN', 'Aggregation'],
                'companies' => ['Uber', 'Ola', 'Lyft'],
                'acceptance_rate' => 38.40,
                'order_sensitive' => true,
                'description' => "Compute the **cancellation rate** of requests with **unbanned users** (BOTH client and driver must have `banned = 'No'`) each day between `'2013-10-01'` and `'2013-10-03'` inclusive, provided there is at least one valid trip on that day.\n\nThe cancellation rate is `(cancelled by driver or client) / total unbanned requests` rounded to **2 decimal places**.\n\nReturn `Day` and `Cancellation Rate` ordered by `Day` ascending.",
                'constraints' => ["status is 'completed', 'cancelled_by_driver', or 'cancelled_by_client'.", 'Include only dates with >= 1 unbanned trip.'],
                'hints' => ["Join Users twice: once for client_id (c.banned = 'No') and once for driver_id (d.banned = 'No').", "Filter request_at BETWEEN '2013-10-01' AND '2013-10-03'."],
                'schema' => "CREATE TABLE Users (users_id INT PRIMARY KEY, banned TEXT, role TEXT);\nCREATE TABLE Trips (id INT PRIMARY KEY, client_id INT, driver_id INT, city_id INT, status TEXT, request_at TEXT);",
                'starter' => "-- Return Day, \"Cancellation Rate\"\n",
                'reference_sql' => "SELECT t.request_at AS Day, ROUND(AVG(CASE WHEN t.status != 'completed' THEN 1.0 ELSE 0.0 END), 2) AS \"Cancellation Rate\" FROM Trips t JOIN Users c ON c.users_id = t.client_id AND c.banned = 'No' JOIN Users d ON d.users_id = t.driver_id AND d.banned = 'No' WHERE t.request_at BETWEEN '2013-10-01' AND '2013-10-03' GROUP BY t.request_at ORDER BY t.request_at ASC",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'No','client'),(2,'Yes','client'),(3,'No','client'),(4,'No','client'),(10,'No','driver'),(11,'No','driver'),(12,'No','driver'),(13,'No','driver');\nINSERT INTO Trips VALUES (1,1,10,1,'completed','2013-10-01'),(2,2,11,1,'cancelled_by_driver','2013-10-01'),(3,3,12,6,'completed','2013-10-01'),(4,4,13,6,'cancelled_by_client','2013-10-01'),(5,1,10,1,'completed','2013-10-02'),(6,2,11,6,'completed','2013-10-02'),(7,3,12,6,'completed','2013-10-02'),(8,2,12,12,'completed','2013-10-03'),(9,3,10,12,'completed','2013-10-03'),(10,4,13,12,'cancelled_by_driver','2013-10-03');",
                        'explanation' => 'Oct 1: 1/3 = 0.33 (trip 2 excluded because user 2 is banned). Oct 2: 0.00. Oct 3: 0.50.',
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'No','client'),(2,'No','driver'),(3,'Yes','driver');\nINSERT INTO Trips VALUES (1,1,3,1,'cancelled_by_driver','2013-10-01'),(2,1,2,1,'completed','2013-10-02');",
                        'explanation' => 'Oct 1 has zero unbanned trips so only Oct 2 appears with 0.0.',
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'No','client'),(2,'No','driver');\nINSERT INTO Trips VALUES (1,1,2,1,'cancelled_by_client','2013-10-03');",
                    ],
                    [
                        'seed' => "INSERT INTO Users VALUES (1,'Yes','client'),(2,'No','driver');\nINSERT INTO Trips VALUES (1,1,2,1,'cancelled_by_driver','2013-10-01');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-human-traffic-of-stadium',
                'title' => 'Human Traffic of Stadium',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Gaps and Islands', 'Window Functions'],
                'companies' => ['Meta', 'Google', 'Airbnb'],
                'acceptance_rate' => 51.20,
                'order_sensitive' => true,
                'description' => "Display records with **three or more rows with consecutive `id`s** where `people >= 100` for each row in the streak.\n\nReturn `id`, `visit_date`, `people` ordered by `visit_date` ascending.",
                'constraints' => ['id strictly increases with visit_date.'],
                'hints' => ['Filter people >= 100, then compute grp = id - ROW_NUMBER() OVER (ORDER BY id). Consecutive ids share the exact same grp value!'],
                'schema' => 'CREATE TABLE Stadium (id INT PRIMARY KEY, visit_date TEXT, people INT);',
                'starter' => "-- Return id, visit_date, people ordered by visit_date ASC\n",
                'reference_sql' => 'WITH filtered AS (SELECT id, visit_date, people, id - ROW_NUMBER() OVER (ORDER BY id) AS grp FROM Stadium WHERE people >= 100), counts AS (SELECT id, visit_date, people, COUNT(*) OVER (PARTITION BY grp) AS streak FROM filtered) SELECT id, visit_date, people FROM counts WHERE streak >= 3 ORDER BY visit_date ASC',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Stadium VALUES (1,'2017-01-01',10),(2,'2017-01-02',109),(3,'2017-01-03',150),(4,'2017-01-04',99),(5,'2017-01-05',145),(6,'2017-01-06',1455),(7,'2017-01-07',199),(8,'2017-01-09',188);",
                        'explanation' => 'Ids 5, 6, 7, 8 form a 4-day streak with >= 100 people.',
                    ],
                    [
                        'seed' => "INSERT INTO Stadium VALUES (1,'2020-01-01',100),(2,'2020-01-02',100),(4,'2020-01-04',100),(5,'2020-01-05',100);",
                        'explanation' => 'Id 3 is missing, breaking the streak into two 2-day groups (none >= 3).',
                    ],
                    [
                        'seed' => "INSERT INTO Stadium VALUES (1,'2020-02-01',200),(2,'2020-02-02',200),(3,'2020-02-03',200);",
                    ],
                    [
                        'seed' => "INSERT INTO Stadium VALUES (1,'2021-01-01',120),(2,'2021-01-02',120),(3,'2021-01-03',120),(4,'2021-01-04',50),(5,'2021-01-05',300),(6,'2021-01-06',300),(7,'2021-01-07',300);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-median-employee-salary',
                'title' => 'Median Employee Salary',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Window Functions', 'Statistics'],
                'companies' => ['Google', 'Microsoft', 'LinkedIn'],
                'acceptance_rate' => 62.40,
                'description' => "Find the **median salary** employee row(s) of each `company`.\n\nIf a company has an odd number of employees, return the single middle row; if even, return both middle rows.\n\nReturn columns `id`, `company`, `salary` in any order.",
                'constraints' => ['Solve cleanly using window functions (ROW_NUMBER / COUNT OVER).'],
                'hints' => ['Order by salary ASC, id ASC within each company.', 'A row is in the median if rn BETWEEN total / 2.0 AND total / 2.0 + 1.0.'],
                'schema' => 'CREATE TABLE Employee (id INT PRIMARY KEY, company TEXT, salary INT);',
                'starter' => "-- Return id, company, salary\n",
                'reference_sql' => 'WITH ranked AS (SELECT id, company, salary, ROW_NUMBER() OVER (PARTITION BY company ORDER BY salary ASC, id ASC) AS rn, COUNT(*) OVER (PARTITION BY company) AS cnt FROM Employee) SELECT id, company, salary FROM ranked WHERE rn BETWEEN cnt * 1.0 / 2 AND cnt * 1.0 / 2 + 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'A',2341),(2,'A',341),(3,'A',15),(4,'A',15314),(5,'A',451),(6,'A',513),(7,'B',15),(8,'B',13),(9,'B',1154),(10,'B',1345),(11,'B',1221),(12,'B',234),(13,'C',2345),(14,'C',2645),(15,'C',2645),(16,'C',2652),(17,'C',65);",
                        'explanation' => 'A (6 rows): 451 & 513; B (6 rows): 234 & 1154; C (5 rows): 2645.',
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'X',100),(2,'X',200),(3,'X',300);",
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'Solo',999);",
                    ],
                    [
                        'seed' => "INSERT INTO Employee VALUES (1,'Tie',10),(2,'Tie',10),(3,'Tie',10),(4,'Tie',10);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-running-total-gender',
                'title' => 'Running Total for Different Genders',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'Running Sum'],
                'companies' => ['Flipkart', 'Amazon', 'Paytm'],
                'acceptance_rate' => 84.50,
                'order_sensitive' => true,
                'description' => "Find the cumulative total score (`total`) for each `gender` on each day.\n\nReturn `gender`, `day`, `total` ordered by `gender` ascending, `day` ascending.",
                'constraints' => ['(gender, day) is the primary key.'],
                'hints' => ['Use SUM(score_points) OVER (PARTITION BY gender ORDER BY day ASC).'],
                'schema' => 'CREATE TABLE Scores (player_name TEXT, gender TEXT, day TEXT, score_points INT, PRIMARY KEY (gender, day));',
                'starter' => "-- Return gender, day, total ordered by gender ASC, day ASC\nSELECT ",
                'reference_sql' => 'SELECT gender, day, SUM(score_points) OVER (PARTITION BY gender ORDER BY day ASC) AS total FROM Scores ORDER BY gender ASC, day ASC',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Scores VALUES ('Aron','F','2020-01-01',17),('Alice','F','2020-01-07',23),('Bajrang','M','2020-01-07',7),('Khali','M','2019-12-25',11),('Slaman','M','2019-12-30',13),('Joe','M','2019-12-31',3),('Jose','M','2019-12-18',2),('Priya','F','2019-12-31',23),('Priyanka','F','2019-12-30',17);",
                        'explanation' => 'Running totals grow independently for F and M in chronological order.',
                    ],
                    [
                        'seed' => "INSERT INTO Scores VALUES ('A','F','2026-01-01',10),('B','F','2026-01-02',15),('C','M','2026-01-01',20);",
                    ],
                    [
                        'seed' => "INSERT INTO Scores VALUES ('Solo','M','2026-01-05',42);",
                    ],
                    [
                        'seed' => "INSERT INTO Scores VALUES ('P1','F','2026-02-01',0),('P2','F','2026-02-02',50);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-tournament-winners',
                'title' => 'Tournament Winners',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'UNION ALL', 'Window Functions'],
                'companies' => ['Google', 'Dream11', 'Meta'],
                'acceptance_rate' => 50.40,
                'description' => "The winner in each `group_id` is the player who scored the **highest total points** across all matches.\n\nIn case of a tie, the player with the **lowest `player_id`** wins.\n\nReturn `group_id`, `player_id` for each group.",
                'constraints' => ['A player may appear as first_player, second_player, or have zero matches (total 0 points).'],
                'hints' => ['Unpivot Matches with UNION ALL (first_player/first_score and second_player/second_score).', 'LEFT JOIN Players so players with 0 matches are still considered, then rank by total_score DESC, player_id ASC.'],
                'schema' => "CREATE TABLE Players (player_id INT PRIMARY KEY, group_id INT);\nCREATE TABLE Matches (match_id INT PRIMARY KEY, first_player INT, second_player INT, first_score INT, second_score INT);",
                'starter' => "-- Return group_id, player_id for each group winner\n",
                'reference_sql' => 'WITH scores AS (SELECT first_player AS player_id, first_score AS pts FROM Matches UNION ALL SELECT second_player AS player_id, second_score AS pts FROM Matches), totals AS (SELECT p.group_id, p.player_id, COALESCE(SUM(s.pts), 0) AS total_pts FROM Players p LEFT JOIN scores s ON s.player_id = p.player_id GROUP BY p.group_id, p.player_id), ranked AS (SELECT group_id, player_id, ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY total_pts DESC, player_id ASC) AS rn FROM totals) SELECT group_id, player_id FROM ranked WHERE rn = 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Players VALUES (15,1),(25,1),(30,1),(45,1),(10,2),(35,2),(50,2),(20,3),(40,3);\nINSERT INTO Matches VALUES (1,15,45,3,0),(2,30,25,1,2),(3,30,15,2,0),(4,40,20,5,2),(5,35,50,1,1);",
                        'explanation' => 'Group 1: player 15 & 30 tie with 3 -> lowest id 15 wins. Group 2: 35 & 50 tie with 1 -> 35 wins. Group 3: 40 has 5.',
                    ],
                    [
                        'seed' => "INSERT INTO Players VALUES (1,10),(2,10);\nINSERT INTO Matches VALUES (1,1,2,4,4);",
                    ],
                    [
                        'seed' => "INSERT INTO Players VALUES (5,1),(3,1);",
                    ],
                    [
                        'seed' => "INSERT INTO Players VALUES (1,1),(2,1),(3,2);\nINSERT INTO Matches VALUES (1,2,3,10,2);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-active-users',
                'title' => 'Active Users (5-Day Login Streak)',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Gaps and Islands', 'Dates', 'CTE'],
                'companies' => ['Meta', 'Netflix', 'Amazon'],
                'acceptance_rate' => 45.60,
                'order_sensitive' => true,
                'description' => "**Active users** are those who logged in to their accounts for **5 or more consecutive days**.\n\nNotice `Logins` may contain multiple rows on the same day for the same user.\n\nReturn `id` and `name` of all active users ordered by `id` ascending.",
                'constraints' => ['Deduplicate (id, login_date) before counting streaks.', 'Ordered by id ASC.'],
                'hints' => ['Deduplicate (id, login_date) with SELECT DISTINCT first.', 'Subtract ROW_NUMBER() days (using JULIANDAY(login_date) - rn) to group consecutive calendar dates into islands.'],
                'schema' => "CREATE TABLE Accounts (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE Logins (id INT, login_date TEXT);",
                'starter' => "-- Return id, name ordered by id ASC\n",
                'reference_sql' => 'WITH distinct_logins AS (SELECT DISTINCT id, login_date FROM Logins), islands AS (SELECT id, CAST(JULIANDAY(login_date) AS INT) - ROW_NUMBER() OVER (PARTITION BY id ORDER BY login_date) AS grp FROM distinct_logins), qualified AS (SELECT id FROM islands GROUP BY id, grp HAVING COUNT(*) >= 5) SELECT DISTINCT a.id, a.name FROM Accounts a JOIN qualified q ON q.id = a.id ORDER BY a.id ASC',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Accounts VALUES (1,'Winston'),(7,'Jonathan');\nINSERT INTO Logins VALUES (7,'2020-05-30'),(1,'2020-05-30'),(7,'2020-05-31'),(7,'2020-06-01'),(7,'2020-06-02'),(7,'2020-06-02'),(7,'2020-06-03'),(1,'2020-06-07');",
                        'explanation' => 'Jonathan logged in May 30 through June 3 (5 distinct consecutive days).',
                    ],
                    [
                        'seed' => "INSERT INTO Accounts VALUES (1,'DuplicateSameDay');\nINSERT INTO Logins VALUES (1,'2025-01-01'),(1,'2025-01-01'),(1,'2025-01-01'),(1,'2025-01-01'),(1,'2025-01-01');",
                        'explanation' => '5 logins on the exact same day is only a 1-day streak, not 5 consecutive days.',
                    ],
                    [
                        'seed' => "INSERT INTO Accounts VALUES (1,'A'),(2,'B');\nINSERT INTO Logins VALUES (2,'2025-02-26'),(2,'2025-02-27'),(2,'2025-02-28'),(2,'2025-03-01'),(2,'2025-03-02');",
                    ],
                    [
                        'seed' => "INSERT INTO Accounts VALUES (3,'GapUser');\nINSERT INTO Logins VALUES (3,'2025-04-01'),(3,'2025-04-02'),(3,'2025-04-03'),(3,'2025-04-04'),(3,'2025-04-06');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-find-median-given-frequency',
                'title' => 'User Purchase Platform Split',
                'difficulty' => Problem::DIFFICULTY_HARD,
                'tags' => ['SQL', 'Aggregation', 'CASE WHEN'],
                'companies' => ['Meta', 'Flipkart', 'Amazon'],
                'acceptance_rate' => 49.10,
                'description' => "For each `spend_date` and `platform` (`'desktop'`, `'mobile'`, and `'both'`), report the total `total_amount` and `total_users` who purchased using ONLY desktop, ONLY mobile, or BOTH platforms on that date.\n\nAll 3 platforms must appear for every distinct `spend_date` present in `Spending` (use `0` if no users matched).",
                'constraints' => ["Each row in output: spend_date, platform, total_amount, total_users."],
                'hints' => ['First classify each (spend_date, user_id) as desktop, mobile, or both.', 'Cross-join distinct spend_dates with the 3 platform labels so 0-count rows are never missing.'],
                'schema' => 'CREATE TABLE Spending (user_id INT, spend_date TEXT, platform TEXT, amount INT, PRIMARY KEY (user_id, spend_date, platform));',
                'starter' => "-- Return spend_date, platform, total_amount, total_users\n",
                'reference_sql' => "WITH user_day AS (SELECT spend_date, user_id, CASE WHEN COUNT(DISTINCT platform) = 2 THEN 'both' ELSE MAX(platform) END AS platform, SUM(amount) AS amt FROM Spending GROUP BY spend_date, user_id), grid AS (SELECT DISTINCT s.spend_date, p.platform FROM Spending s CROSS JOIN (SELECT 'desktop' AS platform UNION ALL SELECT 'mobile' UNION ALL SELECT 'both') p) SELECT g.spend_date, g.platform, COALESCE(SUM(u.amt), 0) AS total_amount, COUNT(u.user_id) AS total_users FROM grid g LEFT JOIN user_day u ON u.spend_date = g.spend_date AND u.platform = g.platform GROUP BY g.spend_date, g.platform",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Spending VALUES (1,'2019-07-01','mobile',100),(1,'2019-07-01','desktop',100),(2,'2019-07-01','mobile',100),(2,'2019-07-02','mobile',100),(3,'2019-07-01','desktop',100),(3,'2019-07-02','desktop',100);",
                        'explanation' => 'On 2019-07-01 user 1 spent 200 across both platforms; on 2019-07-02 both has 0 users.',
                    ],
                    [
                        'seed' => "INSERT INTO Spending VALUES (5,'2025-05-01','desktop',500);",
                        'explanation' => 'mobile and both must still show 0 total_amount and 0 total_users.',
                    ],
                    [
                        'seed' => "INSERT INTO Spending VALUES (1,'2025-06-01','mobile',300),(1,'2025-06-01','desktop',400);",
                    ],
                    [
                        'seed' => "INSERT INTO Spending VALUES (1,'2025-07-01','mobile',50),(2,'2025-07-01','mobile',75);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-friend-requests-most-friends',
                'title' => 'Friend Requests II: Who Has the Most Friends',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'UNION ALL', 'Graphs'],
                'companies' => ['Meta', 'LinkedIn', 'Snap'],
                'acceptance_rate' => 59.30,
                'description' => "Find the person who has the most friends and the total number of friends they have (`id`, `num`).\n\nFriendship is bidirectional: each accepted request `(requester_id, accepter_id)` counts as 1 friend for both people.",
                'constraints' => ['Test cases guarantee a unique single winner.'],
                'hints' => ['Combine requester_id and accepter_id into one list with UNION ALL, then GROUP BY id ORDER BY COUNT(*) DESC LIMIT 1.'],
                'schema' => 'CREATE TABLE RequestAccepted (requester_id INT, accepter_id INT, accept_date TEXT, PRIMARY KEY (requester_id, accepter_id));',
                'starter' => "-- Return id, num\n",
                'reference_sql' => 'WITH edges AS (SELECT requester_id AS id FROM RequestAccepted UNION ALL SELECT accepter_id AS id FROM RequestAccepted) SELECT id, COUNT(*) AS num FROM edges GROUP BY id ORDER BY num DESC LIMIT 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO RequestAccepted VALUES (1,2,'2016-06-03'),(1,3,'2016-06-08'),(2,3,'2016-06-08'),(3,4,'2016-06-09');",
                        'explanation' => 'User 3 is friends with 1, 2, and 4 -> 3 friends.',
                    ],
                    [
                        'seed' => "INSERT INTO RequestAccepted VALUES (10,20,'2025-01-01'),(10,30,'2025-01-02');",
                    ],
                    [
                        'seed' => "INSERT INTO RequestAccepted VALUES (5,9,'2025-01-01'),(6,9,'2025-01-02'),(7,9,'2025-01-03');",
                    ],
                    [
                        'seed' => "INSERT INTO RequestAccepted VALUES (1,2,'2025-01-01'),(2,3,'2025-01-02'),(3,4,'2025-01-03'),(4,2,'2025-01-04');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-confirmation-rate',
                'title' => 'Confirmation Rate',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'LEFT JOIN', 'CASE WHEN'],
                'companies' => ['Meta', 'Razorpay', 'PhonePe'],
                'acceptance_rate' => 64.20,
                'description' => "The **confirmation rate** of a user is the number of `'confirmed'` messages divided by total confirmation requests, rounded to **2 decimal places**.\n\nUsers who did not request any confirmation message have a rate of `0`.\n\nReturn `user_id`, `confirmation_rate`.",
                'constraints' => ["action is 'confirmed' or 'timeout'."],
                'hints' => ['LEFT JOIN Signups to Confirmations and average CASE WHEN action = "confirmed" THEN 1.0 ELSE 0.0 END.'],
                'schema' => "CREATE TABLE Signups (user_id INT PRIMARY KEY, time_stamp TEXT);\nCREATE TABLE Confirmations (user_id INT, time_stamp TEXT, action TEXT, PRIMARY KEY (user_id, time_stamp));",
                'starter' => "-- Return user_id, confirmation_rate\nSELECT ",
                'reference_sql' => "SELECT s.user_id, ROUND(AVG(CASE WHEN c.action = 'confirmed' THEN 1.0 ELSE 0.0 END), 2) AS confirmation_rate FROM Signups s LEFT JOIN Confirmations c ON c.user_id = s.user_id GROUP BY s.user_id",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Signups VALUES (3,'2020-03-21 10:16:13'),(7,'2020-01-04 13:57:59'),(2,'2020-07-29 23:09:44'),(6,'2020-12-09 10:39:37');\nINSERT INTO Confirmations VALUES (3,'2021-01-06 03:30:46','timeout'),(3,'2021-07-14 14:00:00','timeout'),(7,'2021-06-12 11:57:29','confirmed'),(7,'2021-06-13 12:58:28','confirmed'),(7,'2021-06-14 13:59:27','confirmed'),(2,'2021-01-22 00:00:00','confirmed'),(2,'2021-02-28 23:59:59','timeout');",
                        'explanation' => 'User 6 never requested -> 0.00; User 3 -> 0.00; User 7 -> 1.00; User 2 -> 0.50.',
                    ],
                    [
                        'seed' => "INSERT INTO Signups VALUES (1,'2025-01-01 00:00:00');",
                    ],
                    [
                        'seed' => "INSERT INTO Signups VALUES (1,'2025-01-01 00:00:00'),(2,'2025-01-01 00:00:00');\nINSERT INTO Confirmations VALUES (1,'2025-01-02 00:00:00','confirmed'),(1,'2025-01-03 00:00:00','timeout'),(1,'2025-01-04 00:00:00','confirmed');",
                    ],
                    [
                        'seed' => "INSERT INTO Signups VALUES (9,'2025-02-01 00:00:00');\nINSERT INTO Confirmations VALUES (9,'2025-02-01 00:01:00','timeout');",
                    ],
                ],
            ],
            [
                'slug' => 'sql-last-person-to-fit-in-the-bus',
                'title' => 'Last Person to Fit in the Bus',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'Window Functions', 'Running Sum'],
                'companies' => ['Amazon', 'Uber', 'Flipkart'],
                'acceptance_rate' => 67.90,
                'description' => "People board a bus in order of `turn` (`1, 2, ...`). The bus has a maximum weight capacity of **1000 kilograms**.\n\nFind the `person_name` of the **last** person who can board without exceeding 1000 kg total weight.",
                'constraints' => ['At least the first person always fits (<= 1000 kg).'],
                'hints' => ['Compute running SUM(weight) OVER (ORDER BY turn ASC), filter <= 1000, and pick the row with the largest turn.'],
                'schema' => 'CREATE TABLE Queue (person_id INT PRIMARY KEY, person_name TEXT, weight INT, turn INT);',
                'starter' => "-- Return person_name\n",
                'reference_sql' => 'WITH boarded AS (SELECT person_name, turn, SUM(weight) OVER (ORDER BY turn ASC) AS cum_weight FROM Queue) SELECT person_name FROM boarded WHERE cum_weight <= 1000 ORDER BY turn DESC LIMIT 1',
                'cases' => [
                    [
                        'seed' => "INSERT INTO Queue VALUES (5,'Alice',250,1),(4,'Bob',175,5),(3,'Alex',350,2),(6,'John Cena',400,3),(1,'Winston',500,6),(2,'Marie',200,4);",
                        'explanation' => 'Turn order: Alice (250), Alex (600), John Cena (1000). Marie (1200) exceeds limit.',
                    ],
                    [
                        'seed' => "INSERT INTO Queue VALUES (1,'Riya',950,1),(2,'Karan',100,2);",
                        'explanation' => 'Only Riya fits.',
                    ],
                    [
                        'seed' => "INSERT INTO Queue VALUES (1,'P1',300,1),(2,'P2',300,2),(3,'P3',300,3);",
                    ],
                    [
                        'seed' => "INSERT INTO Queue VALUES (1,'Exact',1000,1);",
                    ],
                ],
            ],
            [
                'slug' => 'sql-movie-rating-top-user-and-film',
                'title' => 'Movie Rating Leader',
                'difficulty' => Problem::DIFFICULTY_MEDIUM,
                'tags' => ['SQL', 'UNION ALL', 'Aggregation'],
                'companies' => ['Netflix', 'Amazon', 'Hotstar'],
                'acceptance_rate' => 42.70,
                'order_sensitive' => true,
                'description' => "Write a SQL query that outputs **two rows** in a single column `results`:\n1. First row: the `name` of the user who has rated the greatest number of movies (tie-breaker: lexicographically smaller name).\n2. Second row: the `title` of the movie with the highest average rating in **February 2020** (`2020-02`) (tie-breaker: lexicographically smaller title).",
                'constraints' => ['Return 2 rows even if the user name and movie title happen to be identical (use UNION ALL).'],
                'hints' => ['Wrap each subquery in parentheses/CTEs with ORDER BY ... LIMIT 1 and combine using UNION ALL.'],
                'schema' => "CREATE TABLE Movies (movie_id INT PRIMARY KEY, title TEXT);\nCREATE TABLE Users (user_id INT PRIMARY KEY, name TEXT);\nCREATE TABLE MovieRating (movie_id INT, user_id INT, rating INT, created_at TEXT, PRIMARY KEY (movie_id, user_id));",
                'starter' => "-- Return results column (2 rows)\n",
                'reference_sql' => "SELECT results FROM (SELECT u.name AS results FROM Users u JOIN MovieRating mr ON mr.user_id = u.user_id GROUP BY u.user_id, u.name ORDER BY COUNT(*) DESC, u.name ASC LIMIT 1) UNION ALL SELECT results FROM (SELECT m.title AS results FROM Movies m JOIN MovieRating mr ON mr.movie_id = m.movie_id WHERE SUBSTR(mr.created_at, 1, 7) = '2020-02' GROUP BY m.movie_id, m.title ORDER BY AVG(mr.rating) DESC, m.title ASC LIMIT 1)",
                'cases' => [
                    [
                        'seed' => "INSERT INTO Movies VALUES (1,'Avengers'),(2,'Frozen 2'),(3,'Joker');\nINSERT INTO Users VALUES (1,'Daniel'),(2,'Monica'),(3,'Maria'),(4,'James');\nINSERT INTO MovieRating VALUES (1,1,3,'2020-01-12'),(1,2,4,'2020-02-11'),(1,3,2,'2020-02-12'),(1,4,1,'2020-01-01'),(2,1,5,'2020-02-17'),(2,2,2,'2020-02-01'),(2,3,2,'2020-03-01'),(3,1,3,'2020-02-22'),(3,2,4,'2020-02-25');",
                        'explanation' => 'Daniel and Monica both rated 3 movies -> Daniel wins alphabetically. Frozen 2 and Joker tie at 3.5 avg in Feb 2020 -> Frozen 2 wins alphabetically.',
                    ],
                    [
                        'seed' => "INSERT INTO Movies VALUES (1,'Alpha');\nINSERT INTO Users VALUES (1,'Alpha');\nINSERT INTO MovieRating VALUES (1,1,5,'2020-02-10');",
                        'explanation' => 'UNION ALL ensures both rows are returned even when both strings are Alpha.',
                    ],
                    [
                        'seed' => "INSERT INTO Movies VALUES (1,'Zebra'),(2,'Apple');\nINSERT INTO Users VALUES (1,'Zara'),(2,'Aarav');\nINSERT INTO MovieRating VALUES (1,1,4,'2020-02-05'),(2,2,4,'2020-02-06');",
                    ],
                    [
                        'seed' => "INSERT INTO Movies VALUES (1,'Inception');\nINSERT INTO Users VALUES (1,'Nolan');\nINSERT INTO MovieRating VALUES (1,1,5,'2020-02-29');",
                    ],
                ],
            ],
        ];
    }
}
