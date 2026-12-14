<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Availability;
use App\Services\PlanItService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlanItController extends Controller
{
    public function __construct(private readonly PlanItService $planItService)
    {
    }

    public function state(Request $request): JsonResponse
    {
        $user = $request->user();
        $courses = $user->courses()->withCount('tasks')->orderBy('name')->get();
        $tasks = $this->planItService->sortFormattedTasks($user->tasks()->with('course')->get());

        $availability = $user->availability()->firstOrCreate(
            ['user_id' => $user->id],
            [
                'max_hours_per_day' => 4,
                'weekly_goal_hours' => 20,
                'slots' => Availability::DEFAULT_SLOTS,
                'free_map' => Availability::DEFAULT_FREE_MAP,
            ]
        );

        $reminderSetting = $user->reminderSetting()->firstOrCreate(
            ['user_id' => $user->id],
            ['h3' => true, 'h1' => true]
        );

        $stats = $this->planItService->computeProgressStats($user);

        return response()->json([
            'data' => [
                'courses' => $courses,
                'tasks' => $tasks,
                'availability' => [
                    'maxHoursPerDay' => (float) $availability->max_hours_per_day,
                    'weeklyGoalHours' => (float) $availability->weekly_goal_hours,
                    'slots' => $availability->slots,
                    'freeMap' => $availability->free_map,
                ],
                'reminders' => [
                    'h3' => (bool) $reminderSetting->h3,
                    'h1' => (bool) $reminderSetting->h1,
                ],
                'schedule' => $stats['schedule'],
                'stats' => $stats,
            ],
        ]);
    }

    public function schedule(Request $request): JsonResponse
    {
        $user = $request->user();
        $tasks = $user->tasks()->with('course')->get();
        $availability = $user->availability;

        return response()->json([
            'data' => $this->planItService->generateWeeklySchedule($tasks, $availability),
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->planItService->computeProgressStats($request->user()),
        ]);
    }

    public function resetDemo(Request $request): JsonResponse
    {
        $this->planItService->seedDemoDataForUser($request->user());

        return $this->state($request);
    }
}
