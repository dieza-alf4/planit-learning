<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\PlanItService;
use Illuminate\Database\Seeder;

class PlanItSeeder extends Seeder
{
    /**
     * Seed default demo user and PlanIt initial data (courses, tasks, availability, reminders).
     */
    public function run(): void
    {
        $user = User::firstOrCreate(
            ['email' => 'mahasiswa@planit.ac.id'],
            [
                'name' => 'Mahasiswa PlanIt',
                'password' => 'password123',
            ]
        );

        app(PlanItService::class)->seedDemoDataForUser($user);
    }
}
