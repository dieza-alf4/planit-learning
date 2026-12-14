<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $courses = $request->user()
            ->courses()
            ->withCount('tasks')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $courses,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => ['nullable', 'string', 'max:30'],
            'sks' => ['sometimes', 'integer', 'min:1', 'max:12'],
            'lecturer' => ['nullable', 'string', 'max:255'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $course = $request->user()->courses()->create([
            'name' => $validated['name'],
            'code' => $validated['code'] ?? null,
            'sks' => $validated['sks'] ?? 2,
            'lecturer' => $validated['lecturer'] ?? null,
            'color' => $validated['color'] ?? '#2B3378',
        ]);

        return response()->json([
            'message' => 'Mata kuliah berhasil ditambahkan.',
            'data' => $course,
        ], 201);
    }

    public function show(Request $request, Course $course): JsonResponse
    {
        $this->authorizeOwner($request, $course);

        $course->loadCount('tasks');

        return response()->json([
            'data' => $course,
        ]);
    }

    public function update(Request $request, Course $course): JsonResponse
    {
        $this->authorizeOwner($request, $course);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'code' => ['nullable', 'string', 'max:30'],
            'sks' => ['sometimes', 'integer', 'min:1', 'max:12'],
            'lecturer' => ['nullable', 'string', 'max:255'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $course->update($validated);

        if (isset($validated['name'])) {
            $course->tasks()->update(['course_name' => $course->name]);
        }

        return response()->json([
            'message' => 'Mata kuliah berhasil diperbarui.',
            'data' => $course->fresh(),
        ]);
    }

    public function destroy(Request $request, Course $course): JsonResponse
    {
        $this->authorizeOwner($request, $course);

        $course->delete();

        return response()->json([
            'message' => 'Mata kuliah berhasil dihapus.',
        ]);
    }

    private function authorizeOwner(Request $request, Course $course): void
    {
        abort_if($course->user_id !== $request->user()->id, 403, 'Akses ditolak.');
    }
}
