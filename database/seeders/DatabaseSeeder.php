<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(ReferenceSeeder::class);

        // Local accounts for trying both roles. Change the passwords before any deployment.
        $admin = User::firstOrNew(['email' => (string) config('nusapulse.seed.admin_email')]);
        $admin->forceFill([
            'name' => 'Admin NusaPulse',
            'password' => (string) config('nusapulse.seed.admin_password'),
            'role' => User::ROLE_ADMIN,
            'email_verified_at' => now(),
        ])->save();

        if (app()->environment('local', 'testing')) {
            $user = User::firstOrNew(['email' => 'pengguna@nusapulse.test']);
            $user->forceFill([
                'name' => 'Pengguna Contoh',
                'password' => 'password',
                'role' => User::ROLE_USER,
                'email_verified_at' => now(),
            ])->save();
        }
    }
}
