<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Services\PlanItService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    public function __construct(private readonly PlanItService $planItService)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->tasks()->with('course');

        if ($request->filled('completed')) {
            $query->where('completed', $request->boolean('completed'));
        }

        if ($request->filled('course_id')) {
            $query->where('course_id', (int) $request->input('course_id'));
        }

        $tasks = $this->planItService->sortFormattedTasks($query->get());

        if ($request->filled('category')) {
            $categoryKey = strtolower((string) $request->input('category'));
            $tasks = array_values(array_filter(
                $tasks,
                fn (array $t) => $t['priority']['category']['key'] === $categoryKey
            ));
        }

        return response()->json([
            'data' => $tasks,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateTaskPayload($request);
        [$courseId, $courseName] = $this->resolveCourse($request, $validated);

        $completed = (bool) ($validated['completed'] ?? false);
        $completedWeek = $validated['completed_week'] ?? $validated['completedWeek'] ?? ($completed ? 4 : null);

        $task = $request->user()->tasks()->create([
            'course_id' => $courseId,
            'course_name' => $courseName,
            'title' => $validated['title'],
            'type' => $validated['type'] ?? 'Tugas',
            'deadline' => $validated['deadline'],
            'weight' => $validated['weight'],
            'difficulty' => $validated['difficulty'],
            'estimated_hours' => $validated['estimated_hours'] ?? $validated['estimatedHours'] ?? 2,
            'completed' => $completed,
            'completed_week' => $completed ? $completedWeek : null,
            'completed_at' => $completed ? now() : null,
        ]);

        $task->load('course');

        return response()->json([
            'message' => 'Tugas berhasil ditambahkan.',
            'data' => $this->planItService->formatTask($task),
        ], 201);
    }

    public function show(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $task->load('course');

        return response()->json([
            'data' => $this->planItService->formatTask($task),
        ]);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $validated = $this->validateTaskPayload($request, isUpdate: true);

        $payload = [];

        if (array_key_exists('course_id', $validated) || array_key_exists('course', $validated)) {
            [$courseId, $courseName] = $this->resolveCourse($request, $validated);
            $payload['course_id'] = $courseId;
            $payload['course_name'] = $courseName;
        }

        foreach (['title', 'type', 'deadline', 'weight', 'difficulty'] as $field) {
            if (array_key_exists($field, $validated)) {
                $payload[$field] = $validated[$field];
            }
        }

        if (array_key_exists('estimated_hours', $validated) || array_key_exists('estimatedHours', $validated)) {
            $payload['estimated_hours'] = $validated['estimated_hours'] ?? $validated['estimatedHours'];
        }

        if (array_key_exists('completed', $validated)) {
            $completed = (bool) $validated['completed'];
            $payload['completed'] = $completed;
            $payload['completed_week'] = $completed
                ? ($validated['completed_week'] ?? $validated['completedWeek'] ?? $task->completed_week ?? 4)
                : null;
            $payload['completed_at'] = $completed ? ($task->completed_at ?? now()) : null;
        }

        $task->update($payload);
        $task->load('course');

        return response()->json([
            'message' => 'Tugas berhasil diperbarui.',
            'data' => $this->planItService->formatTask($task),
        ]);
    }

    public function toggle(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);

        $validated = $request->validate([
            'completed_week' => ['nullable', 'integer', 'min:1', 'max:4'],
            'completedWeek' => ['nullable', 'integer', 'min:1', 'max:4'],
        ]);

        $newCompleted = ! $task->completed;
        $week = $validated['completed_week'] ?? $validated['completedWeek'] ?? 4;

        $task->update([
            'completed' => $newCompleted,
            'completed_week' => $newCompleted ? $week : null,
            'completed_at' => $newCompleted ? now() : null,
        ]);

        $task->load('course');

        return response()->json([
            'message' => $newCompleted ? 'Tugas ditandai selesai.' : 'Tugas dibuka kembali.',
            'data' => $this->planItService->formatTask($task),
        ]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $task->delete();

        return response()->json([
            'message' => 'Tugas berhasil dihapus.',
        ]);
    }

    public function previewPriority(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['nullable', 'integer'],
            'deadline' => ['required', 'date'],
            'weight' => ['required', 'numeric', 'min:0', 'max:100'],
            'difficulty' => ['required', 'integer', 'min:1', 'max:3'],
        ]);

        $activeTasks = $request->user()
            ->tasks()
            ->where('completed', false)
            ->get();

        $result = $this->planItService->computeTaskRank($validated, $activeTasks);

        return response()->json([
            'data' => $result,
        ]);
    }

    private function validateTaskPayload(Request $request, bool $isUpdate = false): array
    {
        $req = $isUpdate ? 'sometimes' : 'required';

        return $request->validate([
            'course_id' => ['nullable', 'integer'],
            'course' => ['nullable', 'string', 'max:255'],
            'title' => [$req, 'string', 'max:255'],
            'type' => ['sometimes', 'string', 'max:50'],
            'deadline' => [$req, 'date'],
            'weight' => [$req, 'integer', 'min:0', 'max:100'],
            'difficulty' => [$req, 'integer', 'min:1', 'max:3'],
            'estimated_hours' => ['sometimes', 'numeric', 'min:0.5', 'max:200'],
            'estimatedHours' => ['sometimes', 'numeric', 'min:0.5', 'max:200'],
            'completed' => ['sometimes', 'boolean'],
            'completed_week' => ['nullable', 'integer', 'min:1', 'max:4'],
            'completedWeek' => ['nullable', 'integer', 'min:1', 'max:4'],
        ]);
    }

    /**
     * @return array{0: ?int, 1: ?string}
     */
    private function resolveCourse(Request $request, array $validated): array
    {
        $user = $request->user();

        if (! empty($validated['course_id'])) {
            $course = $user->courses()->findOrFail($validated['course_id']);

            return [$course->id, $course->name];
        }

        if (! empty($validated['course'])) {
            $course = $user->courses()->where('name', $validated['course'])->first();

            return [$course?->id, $validated['course']];
        }

        return [null, null];
    }

    private function authorizeOwner(Request $request, Task $task): void
    {
        abort_if($task->user_id !== $request->user()->id, 403, 'Akses ditolak.');
    }
}
