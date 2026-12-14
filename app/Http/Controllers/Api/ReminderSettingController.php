<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PlanItService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReminderSettingController extends Controller
{
    public function __construct(private readonly PlanItService $planItService)
    {
    }

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $setting = $user->reminderSetting()->firstOrCreate(
            ['user_id' => $user->id],
            ['h3' => true, 'h1' => true]
        );

        $tasks = $user->tasks()->with('course')->get();
        $alerts = $this->planItService->getActiveReminders($tasks, $setting);

        return response()->json([
            'data' => [
                'settings' => [
                    'h3' => (bool) $setting->h3,
                    'h1' => (bool) $setting->h1,
                ],
                'alerts' => $alerts,
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'h3' => ['sometimes', 'boolean'],
            'h1' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        $setting = $user->reminderSetting()->firstOrCreate(
            ['user_id' => $user->id],
            ['h3' => true, 'h1' => true]
        );

        $setting->update($validated);
        $tasks = $user->tasks()->with('course')->get();

        return response()->json([
            'message' => 'Pengaturan pengingat berhasil diperbarui.',
            'data' => [
                'settings' => [
                    'h3' => (bool) $setting->h3,
                    'h1' => (bool) $setting->h1,
                ],
                'alerts' => $this->planItService->getActiveReminders($tasks, $setting->fresh()),
            ],
        ]);
    }
}
