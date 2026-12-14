<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AvailabilityController;
use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\PlanItController;
use App\Http\Controllers\Api\ReminderSettingController;
use App\Http\Controllers\Api\TaskController;
use Illuminate\Support\Facades\Route;

// Public Authentication Routes
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Protected PlanIt REST API Routes
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // Full State, Schedule (F2), Dashboard (F3), & Demo Reset
    Route::get('/state', [PlanItController::class, 'state']);
    Route::get('/schedule', [PlanItController::class, 'schedule']);
    Route::get('/dashboard', [PlanItController::class, 'dashboard']);
    Route::post('/reset-demo', [PlanItController::class, 'resetDemo']);

    // Courses CRUD
    Route::apiResource('courses', CourseController::class);

    // Tasks CRUD, Toggle, & Live Priority Preview (F1)
    Route::post('/tasks/preview-priority', [TaskController::class, 'previewPriority']);
    Route::patch('/tasks/{task}/toggle', [TaskController::class, 'toggle']);
    Route::apiResource('tasks', TaskController::class);

    // Weekly Availability Settings (F2)
    Route::get('/availability', [AvailabilityController::class, 'show']);
    Route::put('/availability', [AvailabilityController::class, 'update']);

    // Reminder Settings & Active Alerts (F3)
    Route::get('/reminders', [ReminderSettingController::class, 'show']);
    Route::put('/reminders', [ReminderSettingController::class, 'update']);
});
