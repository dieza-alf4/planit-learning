<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('course_id')->nullable()->constrained()->nullOnDelete();
            $table->string('course_name')->nullable();
            $table->string('title');
            $table->string('type', 50)->default('Tugas');
            $table->date('deadline');
            $table->unsignedTinyInteger('weight')->default(10);
            $table->unsignedTinyInteger('difficulty')->default(2);
            $table->decimal('estimated_hours', 4, 1)->default(2.0);
            $table->boolean('completed')->default(false);
            $table->unsignedTinyInteger('completed_week')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'completed', 'deadline']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
