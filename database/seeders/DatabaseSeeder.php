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
        User::updateOrCreate(['email' => env('NUSAPULSE_ADMIN_EMAIL', 'admin@nusapulse.test')], [
            'name' => 'Admin NusaPulse',
            'password' => env('NUSAPULSE_ADMIN_PASSWORD', 'password'),
            'role' => User::ROLE_ADMIN,
            'email_verified_at' => now(),
        ]);
        User::updateOrCreate(['email' => 'pengguna@nusapulse.test'], [
            'name' => 'Pengguna Contoh',
            'password' => 'password',
            'role' => User::ROLE_USER,
            'email_verified_at' => now(),
        ]);
    }
}
