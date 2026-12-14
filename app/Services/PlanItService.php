<?php

namespace App\Services;

use App\Models\Availability;
use App\Models\Course;
use App\Models\ReminderSetting;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PlanItService
{
    public const DAYS = [
        ['id' => 'sen', 'label' => 'Sen', 'fullName' => 'Senin', 'offset' => 0],
        ['id' => 'sel', 'label' => 'Sel', 'fullName' => 'Selasa', 'offset' => 1],
        ['id' => 'rab', 'label' => 'Rab', 'fullName' => 'Rabu', 'offset' => 2],
        ['id' => 'kam', 'label' => 'Kam', 'fullName' => 'Kamis', 'offset' => 3],
        ['id' => 'jum', 'label' => 'Jum', 'fullName' => 'Jumat', 'offset' => 4],
        ['id' => 'sab', 'label' => 'Sab', 'fullName' => 'Sabtu', 'offset' => 5],
        ['id' => 'min', 'label' => 'Min', 'fullName' => 'Minggu', 'offset' => 6],
    ];

    public function getDaysRemaining(string|\DateTimeInterface $deadline, ?Carbon $now = null): int
    {
        $today = ($now ?? Carbon::today())->copy()->startOfDay();
        $target = Carbon::parse($deadline)->startOfDay();

        return (int) $today->diffInDays($target, false);
    }

    public function getUrgencyFactor(int $daysRemaining): float
    {
        if ($daysRemaining <= 1) {
            return 3.0;
        }
        if ($daysRemaining <= 3) {
            return 2.5;
        }
        if ($daysRemaining <= 7) {
            return 2.0;
        }
        if ($daysRemaining <= 14) {
            return 1.5;
        }

        return 1.0;
    }

    /**
     * @return array{key: string, label: string, thresholdText: string}
     */
    public function getPriorityCategory(float $score): array
    {
        if ($score >= 60) {
            return ['key' => 'kritis', 'label' => 'Kritis', 'thresholdText' => 'Skor ≥ 60'];
        }
        if ($score >= 30) {
            return ['key' => 'penting', 'label' => 'Penting', 'thresholdText' => 'Skor 30–59'];
        }

        return ['key' => 'aman', 'label' => 'Aman', 'thresholdText' => 'Skor < 30'];
    }

    public function getDifficultyLabel(int $difficulty): string
    {
        return match ($difficulty) {
            1 => 'Mudah',
            3 => 'Sulit',
            default => 'Sedang',
        };
    }

    /**
     * Hitung skor prioritas tugas (Fitur F1):
     * Skor = (Bobot Nilai % × Faktor Urgensi) + (5 × Skala Kesulitan 1–3)
     */
    public function calculatePriority(array $input, ?Carbon $now = null): array
    {
        $weight = max(0, min(100, (float) ($input['weight'] ?? 0)));
        $difficulty = max(1, min(3, (int) round((float) ($input['difficulty'] ?? 1))));
        $daysRemaining = isset($input['daysRemaining'])
            ? (int) $input['daysRemaining']
            : $this->getDaysRemaining($input['deadline'], $now);

        $urgencyFactor = $this->getUrgencyFactor($daysRemaining);
        $weightComponent = round($weight * $urgencyFactor, 1);
        $difficultyComponent = 5 * $difficulty;
        $score = round($weightComponent + $difficultyComponent, 1);
        $category = $this->getPriorityCategory($score);

        if ($daysRemaining < 0) {
            $deadlinePhrase = 'Tenggat terlewat '.abs($daysRemaining).' hari';
        } elseif ($daysRemaining === 0) {
            $deadlinePhrase = 'Tenggat hari ini (0 hari lagi)';
        } else {
            $deadlinePhrase = 'Tenggat '.$daysRemaining.' hari lagi';
        }

        $reasons = [
            $deadlinePhrase.', faktor urgensi '.$this->formatNumber($urgencyFactor),
            'Bobot '.$this->formatNumber($weight).'% × '.$this->formatNumber($urgencyFactor).' = '.$this->formatNumber($weightComponent),
            'Kesulitan '.$difficulty.' ('.$this->getDifficultyLabel($difficulty).') × 5 = '.$difficultyComponent,
            'Skor '.$this->formatNumber($weightComponent).' + '.$difficultyComponent.' = '.$this->formatNumber($score).' (Ambang '.$category['label'].': '.$category['thresholdText'].')',
        ];

        return [
            'weight' => $weight,
            'difficulty' => $difficulty,
            'difficultyLabel' => $this->getDifficultyLabel($difficulty),
            'daysRemaining' => $daysRemaining,
            'urgencyFactor' => $urgencyFactor,
            'weightComponent' => $weightComponent,
            'difficultyComponent' => $difficultyComponent,
            'score' => $score,
            'scoreText' => $this->formatNumber($score),
            'category' => $category,
            'reasons' => $reasons,
        ];
    }

    public function formatTask(Task $task, ?Carbon $now = null): array
    {
        $courseName = $task->course?->name ?? $task->course_name ?? '';
        $deadline = $task->deadline instanceof Carbon
            ? $task->deadline->format('Y-m-d')
            : (string) $task->deadline;

        $priority = $this->calculatePriority([
            'weight' => $task->weight,
            'difficulty' => $task->difficulty,
            'deadline' => $deadline,
        ], $now);

        return [
            'id' => $task->id,
            'course_id' => $task->course_id,
            'title' => $task->title,
            'course' => $courseName,
            'type' => $task->type,
            'deadline' => $deadline,
            'weight' => $task->weight,
            'difficulty' => $task->difficulty,
            'estimatedHours' => (float) $task->estimated_hours,
            'completed' => (bool) $task->completed,
            'completedWeek' => $task->completed_week,
            'completedAt' => $task->completed_at?->toISOString(),
            'priority' => $priority,
        ];
    }

    /**
     * @param  Collection<int, Task>  $tasks
     */
    public function sortFormattedTasks(Collection $tasks, ?Carbon $now = null): array
    {
        $items = $tasks->map(fn (Task $t) => $this->formatTask($t, $now))->all();

        usort($items, function (array $a, array $b) {
            if ($b['priority']['score'] !== $a['priority']['score']) {
                return $b['priority']['score'] <=> $a['priority']['score'];
            }
            if ($a['priority']['daysRemaining'] !== $b['priority']['daysRemaining']) {
                return $a['priority']['daysRemaining'] <=> $b['priority']['daysRemaining'];
            }

            return $b['weight'] <=> $a['weight'];
        });

        return $items;
    }

    public function computeTaskRank(array $candidateInput, Collection $existingActiveTasks, ?Carbon $now = null): array
    {
        $candidatePriority = $this->calculatePriority($candidateInput, $now);
        $rank = 1;
        $candidateId = $candidateInput['id'] ?? null;

        foreach ($existingActiveTasks as $task) {
            if ($candidateId && (int) $task->id === (int) $candidateId) {
                continue;
            }
            $tp = $this->calculatePriority([
                'weight' => $task->weight,
                'difficulty' => $task->difficulty,
                'deadline' => $task->deadline->format('Y-m-d'),
            ], $now);

            if ($tp['score'] > $candidatePriority['score']) {
                $rank++;
            } elseif ($tp['score'] === $candidatePriority['score'] && $tp['daysRemaining'] < $candidatePriority['daysRemaining']) {
                $rank++;
            }
        }

        return [
            'rank' => $rank,
            'totalActive' => $existingActiveTasks->count() + ($candidateId ? 0 : 1),
            'priority' => $candidatePriority,
        ];
    }

    /**
     * Alokasi sesi belajar otomatis berdasarkan urutan skor prioritas F1 tertinggi (Fitur F2).
     *
     * @param  Collection<int, Task>  $tasks
     */
    public function generateWeeklySchedule(Collection $tasks, ?Availability $availability, ?Carbon $now = null): array
    {
        $slots = ($availability && ! empty($availability->slots))
            ? $availability->slots
            : Availability::DEFAULT_SLOTS;
        $freeMap = ($availability && is_array($availability->free_map))
            ? $availability->free_map
            : [];
        $maxHoursPerDay = ($availability && $availability->max_hours_per_day > 0)
            ? (float) $availability->max_hours_per_day
            : 4.0;

        $activeTasks = $tasks->filter(function (Task $task) use ($now) {
            if ($task->completed) {
                return false;
            }

            return $this->getDaysRemaining($task->deadline, $now) >= 0;
        });

        $sortedTasks = $this->sortFormattedTasks($activeTasks, $now);

        $remainingByTaskId = [];
        $allocatedByTaskId = [];
        $totalRequiredHours = 0.0;
        $criticalImportantRequiredHours = 0.0;

        foreach ($sortedTasks as $task) {
            $est = max(0.5, (float) $task['estimatedHours']);
            $remainingByTaskId[$task['id']] = $est;
            $allocatedByTaskId[$task['id']] = 0.0;
            $totalRequiredHours += $est;

            if (in_array($task['priority']['category']['key'], ['kritis', 'penting'], true)) {
                $criticalImportantRequiredHours += $est;
            }
        }

        $totalFreeSlotHours = 0.0;
        $effectiveCapacityHours = 0.0;
        $dayUsedHours = [];
        $grid = [];

        foreach (self::DAYS as $day) {
            $dayId = $day['id'];
            $dayUsedHours[$dayId] = 0.0;
            $grid[$dayId] = [];
            $dayFreeHours = 0.0;

            foreach ($slots as $slot) {
                $slotId = $slot['id'];
                $duration = (float) $slot['duration'];
                $isFree = ! empty($freeMap[$dayId.'_'.$slotId]);
                if ($isFree) {
                    $dayFreeHours += $duration;
                }

                $grid[$dayId][$slotId] = [
                    'dayId' => $dayId,
                    'slotId' => $slotId,
                    'slotDuration' => $duration,
                    'isFree' => $isFree,
                    'sessions' => [],
                    'freeRemaining' => $isFree ? $duration : 0.0,
                ];
            }

            $totalFreeSlotHours += $dayFreeHours;
            $effectiveCapacityHours += min($dayFreeHours, $maxHoursPerDay);
        }

        $totalScheduledHours = 0.0;

        foreach ($sortedTasks as $task) {
            $taskId = $task['id'];
            foreach (self::DAYS as $day) {
                if ($remainingByTaskId[$taskId] <= 0) {
                    break;
                }
                $dayId = $day['id'];
                $dayCapRemaining = $maxHoursPerDay - $dayUsedHours[$dayId];
                if ($dayCapRemaining <= 0) {
                    continue;
                }

                foreach ($slots as $slot) {
                    if ($remainingByTaskId[$taskId] <= 0) {
                        break;
                    }
                    $dayCapRemaining = $maxHoursPerDay - $dayUsedHours[$dayId];
                    if ($dayCapRemaining <= 0) {
                        break;
                    }

                    $slotId = $slot['id'];
                    $cell = &$grid[$dayId][$slotId];
                    if (! $cell['isFree'] || $cell['freeRemaining'] <= 0) {
                        continue;
                    }

                    $alloc = round(min($remainingByTaskId[$taskId], $cell['freeRemaining'], $dayCapRemaining), 1);
                    if ($alloc <= 0) {
                        continue;
                    }

                    $cell['sessions'][] = [
                        'taskId' => $taskId,
                        'title' => $task['title'],
                        'course' => $task['course'],
                        'hours' => $alloc,
                        'score' => $task['priority']['score'],
                        'category' => $task['priority']['category'],
                        'daysRemaining' => $task['priority']['daysRemaining'],
                    ];

                    $cell['freeRemaining'] = round($cell['freeRemaining'] - $alloc, 1);
                    $dayUsedHours[$dayId] = round($dayUsedHours[$dayId] + $alloc, 1);
                    $remainingByTaskId[$taskId] = round($remainingByTaskId[$taskId] - $alloc, 1);
                    $allocatedByTaskId[$taskId] = round($allocatedByTaskId[$taskId] + $alloc, 1);
                    $totalScheduledHours = round($totalScheduledHours + $alloc, 1);
                }
            }
        }

        $unallocatedTasks = [];
        $totalShortfallHours = 0.0;
        $criticalImportantShortfall = 0.0;

        foreach ($sortedTasks as $task) {
            $taskId = $task['id'];
            $rem = $remainingByTaskId[$taskId] ?? 0.0;
            if ($rem > 0) {
                $unallocatedTasks[] = [
                    'taskId' => $taskId,
                    'title' => $task['title'],
                    'course' => $task['course'],
                    'missingHours' => $rem,
                    'allocatedHours' => $allocatedByTaskId[$taskId] ?? 0.0,
                    'score' => $task['priority']['score'],
                    'category' => $task['priority']['category'],
                ];
                $totalShortfallHours = round($totalShortfallHours + $rem, 1);
                if (in_array($task['priority']['category']['key'], ['kritis', 'penting'], true)) {
                    $criticalImportantShortfall = round($criticalImportantShortfall + $rem, 1);
                }
            }
        }

        return [
            'days' => self::DAYS,
            'slots' => $slots,
            'grid' => $grid,
            'dayUsedHours' => $dayUsedHours,
            'maxHoursPerDay' => $maxHoursPerDay,
            'totalFreeSlotHours' => round($totalFreeSlotHours, 1),
            'effectiveCapacityHours' => round($effectiveCapacityHours, 1),
            'totalScheduledHours' => round($totalScheduledHours, 1),
            'totalRequiredHours' => round($totalRequiredHours, 1),
            'criticalImportantRequiredHours' => round($criticalImportantRequiredHours, 1),
            'totalShortfallHours' => $totalShortfallHours,
            'criticalImportantShortfall' => $criticalImportantShortfall,
            'isOverloaded' => $totalShortfallHours > 0 || $totalRequiredHours > $effectiveCapacityHours,
            'unallocatedTasks' => $unallocatedTasks,
            'allocatedByTaskId' => $allocatedByTaskId,
            'remainingByTaskId' => $remainingByTaskId,
        ];
    }

    /**
     * @param  Collection<int, Task>  $tasks
     */
    public function getActiveReminders(Collection $tasks, ?ReminderSetting $settings, ?Carbon $now = null): array
    {
        $h3 = $settings ? (bool) $settings->h3 : true;
        $h1 = $settings ? (bool) $settings->h1 : true;
        $alerts = [];

        foreach ($tasks as $task) {
            if ($task->completed) {
                continue;
            }
            $days = $this->getDaysRemaining($task->deadline, $now);
            if ($days < 0) {
                continue;
            }

            $matchesH1 = $h1 && $days <= 1;
            $matchesH3Window = $h3 && $days >= 2 && $days <= 3;
            $matchesH3Scheduled = $h3 && $days >= 4 && $days <= 6 && $task->weight >= 15;

            if ($matchesH1 || $matchesH3Window || $matchesH3Scheduled) {
                $tag = $days === 0 ? 'Hari ini' : ($matchesH3Scheduled ? 'H-3' : 'H-'.$days);
                $alerts[] = [
                    'taskId' => $task->id,
                    'title' => $task->title,
                    'course' => $task->course?->name ?? $task->course_name ?? '',
                    'daysRemaining' => $days,
                    'isImmediate' => $matchesH1 || $matchesH3Window,
                    'tag' => $tag,
                    'rule' => $matchesH1 ? 'H-1' : 'H-3',
                ];
            }
        }

        usort($alerts, fn (array $a, array $b) => $a['daysRemaining'] <=> $b['daysRemaining']);

        return $alerts;
    }

    /**
     * Hitung statistik ringkasan & grafik untuk Fitur F3 (Progres Belajar).
     */
    public function computeProgressStats(User $user, ?Carbon $now = null): array
    {
        $tasks = $user->tasks()->with('course')->get();
        $availability = $user->availability;
        $reminderSetting = $user->reminderSetting;
        $schedule = $this->generateWeeklySchedule($tasks, $availability, $now);

        $completedCount = 0;
        $overdueCount = 0;
        $ongoingCount = 0;
        $criticalTasks = [];
        $atRiskList = [];
        $weeklyCompleted = [0, 0, 0, 0];

        foreach ($tasks as $task) {
            $formatted = $this->formatTask($task, $now);
            $priority = $formatted['priority'];

            if ($task->completed) {
                $completedCount++;
                $weekIdx = ($task->completed_week >= 1 && $task->completed_week <= 4)
                    ? ($task->completed_week - 1)
                    : 3;
                $weeklyCompleted[$weekIdx]++;
            } elseif ($priority['daysRemaining'] < 0) {
                $overdueCount++;
            } else {
                $ongoingCount++;
                $missing = $schedule['remainingByTaskId'][$task->id] ?? 0.0;
                $isNearShortfall = $priority['category']['key'] === 'penting'
                    && $priority['daysRemaining'] <= 3
                    && $missing > 0;

                if ($priority['category']['key'] === 'kritis' || $isNearShortfall) {
                    $atRiskList[] = [
                        'task' => $formatted,
                        'priority' => $priority,
                        'missingHours' => $missing,
                        'allocatedHours' => $schedule['allocatedByTaskId'][$task->id] ?? 0.0,
                    ];
                }

                if ($priority['category']['key'] === 'kritis') {
                    $criticalTasks[] = $formatted;
                }
            }
        }

        usort($atRiskList, fn (array $a, array $b) => $b['priority']['score'] <=> $a['priority']['score']);

        $totalTasks = $tasks->count();
        $completionPct = $totalTasks > 0 ? (int) round(($completedCount / $totalTasks) * 100) : 0;
        $weeklyGoal = ($availability && $availability->weekly_goal_hours > 0)
            ? (float) $availability->weekly_goal_hours
            : 20.0;
        $schedulePct = $weeklyGoal > 0
            ? min(100, (int) round(($schedule['totalScheduledHours'] / $weeklyGoal) * 100))
            : 0;

        return [
            'totalTasks' => $totalTasks,
            'completedCount' => $completedCount,
            'overdueCount' => $overdueCount,
            'ongoingCount' => $ongoingCount,
            'atRiskCount' => count($atRiskList),
            'atRiskList' => $atRiskList,
            'criticalCount' => count($criticalTasks),
            'criticalTasks' => $criticalTasks,
            'completionPct' => $completionPct,
            'weeklyGoal' => $weeklyGoal,
            'schedulePct' => $schedulePct,
            'weeklyCompleted' => $weeklyCompleted,
            'schedule' => $schedule,
            'reminders' => $this->getActiveReminders($tasks, $reminderSetting, $now),
        ];
    }

    public function initializeEmptyUser(User $user): void
    {
        $user->availability()->firstOrCreate(
            ['user_id' => $user->id],
            [
                'max_hours_per_day' => 4,
                'weekly_goal_hours' => 20,
                'slots' => Availability::DEFAULT_SLOTS,
                'free_map' => [],
            ]
        );

        $user->reminderSetting()->firstOrCreate(
            ['user_id' => $user->id],
            [
                'h3' => true,
                'h1' => true,
            ]
        );
    }

    public function seedDemoDataForUser(User $user, ?Carbon $baseDate = null): void
    {
        $base = ($baseDate ?? Carbon::today())->copy()->startOfDay();

        DB::transaction(function () use ($user, $base) {
            $user->tasks()->delete();
            $user->courses()->delete();

            $coursesData = [
                ['name' => 'Struktur Data', 'code' => 'IF2120', 'sks' => 3, 'lecturer' => 'Dr. Budi Santoso', 'color' => '#2B3378'],
                ['name' => 'Jaringan', 'code' => 'IF2230', 'sks' => 3, 'lecturer' => 'Ir. Rina Wijaya, M.T.', 'color' => '#F26B43'],
                ['name' => 'Etika Profesi', 'code' => 'KU2010', 'sks' => 2, 'lecturer' => 'Drs. Hendra Kusuma', 'color' => '#F5A83A'],
                ['name' => 'Bahasa Inggris', 'code' => 'KU1024', 'sks' => 2, 'lecturer' => 'Sarah Amanda, M.Pd.', 'color' => '#2E7D32'],
            ];

            $courseMap = [];
            foreach ($coursesData as $data) {
                $course = $user->courses()->create($data);
                $courseMap[$course->name] = $course->id;
            }

            $tasksData = [
                [
                    'title' => 'Laporan Praktikum Struktur Data',
                    'course_name' => 'Struktur Data',
                    'type' => 'Laporan',
                    'offset_days' => 2,
                    'weight' => 20,
                    'difficulty' => 2,
                    'estimated_hours' => 4,
                    'completed' => false,
                    'completed_week' => null,
                ],
                [
                    'title' => 'UTS Dasar-Dasar Jaringan',
                    'course_name' => 'Jaringan',
                    'type' => 'UTS',
                    'offset_days' => 10,
                    'weight' => 30,
                    'difficulty' => 3,
                    'estimated_hours' => 13,
                    'completed' => false,
                    'completed_week' => null,
                ],
                [
                    'title' => 'Makalah Etika Profesi',
                    'course_name' => 'Etika Profesi',
                    'type' => 'Tugas',
                    'offset_days' => 6,
                    'weight' => 15,
                    'difficulty' => 2,
                    'estimated_hours' => 3,
                    'completed' => false,
                    'completed_week' => null,
                ],
                [
                    'title' => 'Kuis Bahasa Inggris',
                    'course_name' => 'Bahasa Inggris',
                    'type' => 'Kuis',
                    'offset_days' => 5,
                    'weight' => 5,
                    'difficulty' => 1,
                    'estimated_hours' => 2,
                    'completed' => false,
                    'completed_week' => null,
                ],
                [
                    'title' => 'Resume Arsitektur TCP/IP',
                    'course_name' => 'Jaringan',
                    'type' => 'Tugas',
                    'offset_days' => -2,
                    'weight' => 10,
                    'difficulty' => 2,
                    'estimated_hours' => 2,
                    'completed' => false,
                    'completed_week' => null,
                ],
                [
                    'title' => 'Latihan Linked List & Stack',
                    'course_name' => 'Struktur Data',
                    'type' => 'Tugas',
                    'offset_days' => -14,
                    'weight' => 10,
                    'difficulty' => 2,
                    'estimated_hours' => 3,
                    'completed' => true,
                    'completed_week' => 1,
                ],
                [
                    'title' => 'Presentasi Studi Kasus Etika TI',
                    'course_name' => 'Etika Profesi',
                    'type' => 'Proyek',
                    'offset_days' => -8,
                    'weight' => 15,
                    'difficulty' => 2,
                    'estimated_hours' => 3,
                    'completed' => true,
                    'completed_week' => 2,
                ],
                [
                    'title' => 'Reading Comprehension Essay',
                    'course_name' => 'Bahasa Inggris',
                    'type' => 'Tugas',
                    'offset_days' => -3,
                    'weight' => 10,
                    'difficulty' => 1,
                    'estimated_hours' => 2,
                    'completed' => true,
                    'completed_week' => 4,
                ],
            ];

            foreach ($tasksData as $item) {
                $offset = $item['offset_days'];
                unset($item['offset_days']);

                $user->tasks()->create([
                    ...$item,
                    'course_id' => $courseMap[$item['course_name']] ?? null,
                    'deadline' => $base->copy()->addDays($offset)->format('Y-m-d'),
                    'completed_at' => $item['completed'] ? $base->copy()->addDays($offset) : null,
                ]);
            }

            $user->availability()->updateOrCreate(
                ['user_id' => $user->id],
                [
                    'max_hours_per_day' => 4,
                    'weekly_goal_hours' => 20,
                    'slots' => Availability::DEFAULT_SLOTS,
                    'free_map' => Availability::DEFAULT_FREE_MAP,
                ]
            );

            $user->reminderSetting()->updateOrCreate(
                ['user_id' => $user->id],
                [
                    'h3' => true,
                    'h1' => true,
                ]
            );
        });
    }

    private function formatNumber(float $value): string
    {
        $rounded = round($value, 1);

        return floor($rounded) === $rounded
            ? (string) (int) $rounded
            : number_format($rounded, 1, '.', '');
    }
}
