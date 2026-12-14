<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlanItWebAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_to_login_and_can_view_auth_pages(): void
    {
        $this->get('/')->assertRedirect(route('login'));
        $this->get('/login')->assertOk()->assertSee('PlanIt');
        $this->get('/register')->assertOk()->assertSee('Buat akun PlanIt');
    }

    public function test_user_can_register_via_blade_and_access_planit_app(): void
    {
        $response = $this->post('/register', [
            'name' => 'Siti Mahasiswa',
            'email' => 'siti@planit.ac.id',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertRedirect(route('planit.home'));
        $this->assertAuthenticated();

        $user = User::where('email', 'siti@planit.ac.id')->firstOrFail();
        $this->assertSame(0, $user->courses()->count());
        $this->assertSame(0, $user->tasks()->count());

        $this->get('/')
            ->assertOk()
            ->assertSee('Siti Mahasiswa')
            ->assertSee('__PLANIT_USER__');
    }

    public function test_user_can_login_use_stateful_api_and_logout(): void
    {
        $user = User::factory()->create([
            'email' => 'andi@planit.ac.id',
            'password' => 'password123',
        ]);

        $this->post('/login', [
            'email' => 'andi@planit.ac.id',
            'password' => 'password123',
        ])->assertRedirect(route('planit.home'));

        $this->assertAuthenticatedAs($user);

        // Stateful session cookie works with /api/state
        $this->getJson('/api/state')
            ->assertOk()
            ->assertJsonStructure(['data' => ['courses', 'tasks', 'availability', 'reminders', 'schedule', 'stats']]);

        $this->post('/logout')->assertRedirect(route('login'));
        $this->assertGuest('web');
    }
}
