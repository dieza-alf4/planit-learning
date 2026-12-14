<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\PlanItSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlanItApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_login_and_fetch_me(): void
    {
        $registerResponse = $this->postJson('/api/register', [
            'name' => 'Budi Mahasiswa',
            'email' => 'budi@planit.ac.id',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $registerResponse->assertCreated()
            ->assertJsonStructure(['message', 'user' => ['id', 'name', 'email'], 'token']);

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'budi@planit.ac.id',
            'password' => 'password123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonStructure(['token', 'user']);

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'budi@planit.ac.id');
    }

    public function test_seeded_state_schedule_and_dashboard_match_planit_logic(): void
    {
        $this->seed(PlanItSeeder::class);
        $user = User::where('email', 'mahasiswa@planit.ac.id')->firstOrFail();
        Sanctum::actingAs($user);

        $state = $this->getJson('/api/state')
            ->assertOk()
            ->assertJsonCount(4, 'data.courses')
            ->assertJsonCount(8, 'data.tasks')
            ->json('data');

        // Verify F3 dashboard counts from seeded data: 3 completed, 1 overdue, 4 active
        $this->assertSame(8, $state['stats']['totalTasks']);
        $this->assertSame(3, $state['stats']['completedCount']);
        $this->assertSame(1, $state['stats']['overdueCount']);
        $this->assertSame(4, $state['stats']['ongoingCount']);
        $this->assertSame([1, 1, 0, 1], $state['stats']['weeklyCompleted']);

        // Verify F2 schedule: 14h free capacity vs 22h required -> overloaded
        $this->assertSame(14, $state['schedule']['effectiveCapacityHours']);
        $this->assertSame(14, $state['schedule']['totalScheduledHours']);
        $this->assertTrue($state['schedule']['isOverloaded']);
    }

    public function test_courses_and_tasks_crud_with_f1_priority_and_authorization(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        Sanctum::actingAs($user);

        $courseRes = $this->postJson('/api/courses', [
            'name' => 'Pemrograman Web',
            'code' => 'IF3110',
            'sks' => 3,
            'lecturer' => 'Dr. Andi',
            'color' => '#2B3378',
        ])->assertCreated();

        $courseId = $courseRes->json('data.id');

        // Weight 20, deadline +2 days (urgency 2.5), difficulty 2 -> (20 * 2.5) + (5 * 2) = 60 (Kritis)
        $taskRes = $this->postJson('/api/tasks', [
            'course_id' => $courseId,
            'title' => 'Tugas REST API',
            'type' => 'Proyek',
            'deadline' => now()->addDays(2)->format('Y-m-d'),
            'weight' => 20,
            'difficulty' => 2,
            'estimatedHours' => 5,
        ])->assertCreated();

        $taskId = $taskRes->json('data.id');
        $this->assertEquals(60, $taskRes->json('data.priority.score'));
        $this->assertSame('kritis', $taskRes->json('data.priority.category.key'));

        // Toggle completion
        $this->patchJson("/api/tasks/{$taskId}/toggle", ['completedWeek' => 2])
            ->assertOk()
            ->assertJsonPath('data.completed', true)
            ->assertJsonPath('data.completedWeek', 2);

        // Preview priority
        $this->postJson('/api/tasks/preview-priority', [
            'deadline' => now()->addDays(1)->format('Y-m-d'),
            'weight' => 25,
            'difficulty' => 3,
        ])->assertOk()
            ->assertJsonPath('data.priority.score', 90);

        // Other user cannot access or delete
        Sanctum::actingAs($otherUser);
        $this->getJson("/api/tasks/{$taskId}")->assertForbidden();
        $this->deleteJson("/api/courses/{$courseId}")->assertForbidden();
    }

    public function test_availability_and_reminders_can_be_updated(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/availability', [
            'maxHoursPerDay' => 5,
            'weeklyGoalHours' => 25,
            'freeMap' => [
                'sen_16-18' => true,
                'rab_19-21' => true,
            ],
        ])->assertOk()
            ->assertJsonPath('data.maxHoursPerDay', 5)
            ->assertJsonPath('data.weeklyGoalHours', 25);

        $this->putJson('/api/reminders', [
            'h3' => false,
            'h1' => true,
        ])->assertOk()
            ->assertJsonPath('data.settings.h3', false)
            ->assertJsonPath('data.settings.h1', true);
    }
}
