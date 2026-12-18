<?php

namespace App\Notifications;

use App\Models\PriceMetric;
use App\Models\Watchlist;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Collection;

class PriceAlert extends Notification implements ShouldQueue
{
    use Queueable;

    /** @param Collection<int, PriceMetric> $hits */
    public function __construct(public Watchlist $watch, public Collection $hits) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return $this->watch->notify_email ? ['database', 'mail'] : ['database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("Alert harga: {$this->watch->commodity->name}")
            ->line($this->headline());
        foreach ($this->lines() as $line) {
            $mail->line($line);
        }

        return $mail->action('Buka watchlist', route('watchlist.index'))
            ->line('Angka berasal dari PIHPS. Perubahan dihitung terhadap harga sepekan sebelumnya.');
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'watchlist_id' => $this->watch->id,
            'commodity' => $this->watch->commodity->name,
            'headline' => $this->headline(),
            'lines' => $this->lines(),
            'date' => $this->hits->first()?->observed_on->toDateString(),
        ];
    }

    private function headline(): string
    {
        $direction = ['up' => 'naik', 'down' => 'turun', 'both' => 'berubah'][$this->watch->direction] ?? 'berubah';

        return sprintf(
            '%s %s minimal %s%% dalam sepekan di %d wilayah.',
            $this->watch->commodity->name, $direction,
            rtrim(rtrim(number_format($this->watch->threshold_pct, 2, ',', '.'), '0'), ','),
            $this->hits->count(),
        );
    }

    /** @return list<string> */
    private function lines(): array
    {
        return array_values($this->hits->map(fn (PriceMetric $m) => sprintf(
            '%s: Rp %s (%s%s%%) pada %s',
            $m->region->name,
            number_format($m->price_idr, 0, ',', '.'),
            $m->wow_pct >= 0 ? '+' : '',
            number_format((float) $m->wow_pct, 1, ',', '.'),
            $m->observed_on->toDateString(),
        ))->all());
    }
}
