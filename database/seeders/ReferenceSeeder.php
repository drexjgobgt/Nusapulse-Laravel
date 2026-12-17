<?php

namespace Database\Seeders;

use App\Models\Commodity;
use App\Models\Province;
use App\Models\Region;
use App\Models\RegionAlias;
use Illuminate\Database\Seeder;

class ReferenceSeeder extends Seeder
{
    public function run(): void
    {
        $data = require database_path('data/reference.php');

        foreach ($data['provinces'] as $province) {
            Province::updateOrCreate(['bps_code' => $province['bps_code']], $province);
        }
        $provinces = Province::pluck('id', 'bps_code');

        foreach ($data['regions'] as [$prov, $code, $name, $lat, $lon, $hub, $adm4, $bi]) {
            Region::updateOrCreate(['bps_code' => $code], [
                'province_id' => $provinces[$prov], 'name' => $name, 'latitude' => $lat, 'longitude' => $lon,
                'is_production_hub' => $hub, 'bmkg_adm4_code' => $adm4, 'bi_regency_id' => $bi,
            ]);
        }
        $regions = Region::pluck('id', 'bps_code');

        foreach ($data['commodities'] as [$name, $category, $bi, $wfp]) {
            Commodity::updateOrCreate(['name' => $name], [
                'category' => $category, 'unit' => 'kg', 'bi_commodity_id' => $bi, 'wfp_name' => $wfp,
            ]);
        }

        foreach ($data['aliases'] as [$source, $raw, $code]) {
            RegionAlias::updateOrCreate(['source' => $source, 'raw_name' => $raw], ['region_id' => $regions[$code]]);
        }
    }
}
