<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Availability;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AvailabilityController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $availability = $request->user()->availability()->firstOrCreate(
            ['user_id' => $request->user()->id],
            [
                'max_hours_per_day' => 4,
                'weekly_goal_hours' => 20,
                'slots' => Availability::DEFAULT_SLOTS,
                'free_map' => Availability::DEFAULT_FREE_MAP,
            ]
        );

        return response()->json([
            'data' => $this->formatAvailability($availability),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'max_hours_per_day' => ['sometimes', 'numeric', 'min:0.5', 'max:24'],
            'maxHoursPerDay' => ['sometimes', 'numeric', 'min:0.5', 'max:24'],
            'weekly_goal_hours' => ['sometimes', 'numeric', 'min:1', 'max:168'],
            'weeklyGoalHours' => ['sometimes', 'numeric', 'min:1', 'max:168'],
            'slots' => ['sometimes', 'array'],
            'slots.*.id' => ['required_with:slots', 'string', 'max:30'],
            'slots.*.label' => ['required_with:slots', 'string', 'max:50'],
            'slots.*.duration' => ['required_with:slots', 'numeric', 'min:0.5', 'max:12'],
            'free_map' => ['sometimes', 'array'],
            'freeMap' => ['sometimes', 'array'],
        ]);

        $availability = $request->user()->availability()->firstOrCreate(
            ['user_id' => $request->user()->id],
            [
                'max_hours_per_day' => 4,
                'weekly_goal_hours' => 20,
                'slots' => Availability::DEFAULT_SLOTS,
                'free_map' => Availability::DEFAULT_FREE_MAP,
            ]
        );

        $payload = [];

        if (isset($validated['max_hours_per_day']) || isset($validated['maxHoursPerDay'])) {
            $payload['max_hours_per_day'] = $validated['max_hours_per_day'] ?? $validated['maxHoursPerDay'];
        }

        if (isset($validated['weekly_goal_hours']) || isset($validated['weeklyGoalHours'])) {
            $payload['weekly_goal_hours'] = $validated['weekly_goal_hours'] ?? $validated['weeklyGoalHours'];
        }

        if (isset($validated['slots'])) {
            $payload['slots'] = $validated['slots'];
        }

        if (isset($validated['free_map']) || isset($validated['freeMap'])) {
            $rawMap = $validated['free_map'] ?? $validated['freeMap'];
            $payload['free_map'] = array_map(fn ($v) => (bool) $v, $rawMap);
        }

        $availability->update($payload);

        return response()->json([
            'message' => 'Pengaturan jam kosong berhasil diperbarui.',
            'data' => $this->formatAvailability($availability->fresh()),
        ]);
    }

    private function formatAvailability(Availability $availability): array
    {
        return [
            'maxHoursPerDay' => (float) $availability->max_hours_per_day,
            'weeklyGoalHours' => (float) $availability->weekly_goal_hours,
            'slots' => $availability->slots,
            'freeMap' => $availability->free_map,
        ];
    }
}
