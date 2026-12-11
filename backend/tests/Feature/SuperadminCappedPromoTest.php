<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\User;
use App\Services\PurchaseQuoteService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Superadmin capped promotional discounts (e.g. "100% off up to ₹2,000" or "up to ₹3,000"):
 * the headline percentage stays 100% while the actual rupee savings and checkout charge
 * enforce the configured cap, without turning the plan into a free ₹0 redemption.
 */
class SuperadminCappedPromoTest extends TestCase
{
    use RefreshDatabase;

    public function test_discount_for_and_pricing_enforce_max_discount_amount_cap(): void
    {
        $this->assertSame(2000, Plan::discountFor(4999, 100, 2000));
        $this->assertSame(3000, Plan::discountFor(4999, 100, 3000));
        $this->assertSame(1999, Plan::discountFor(1999, 100, 2000));
        $this->assertSame(4999, Plan::discountFor(4999, 100, null));
    }

    public function test_superadmin_can_set_100_percent_off_with_2000_cap_and_checkout_charges_2999(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_SUPERADMIN]);
        $student = User::factory()->create(['role' => User::ROLE_USER]);

        $plan = Plan::create([
            'code' => 'expert',
            'name' => 'Expert',
            'audience' => Plan::AUDIENCE_INDIVIDUAL,
            'kind' => Plan::KIND_BASE,
            'list_price' => 4999,
            'discount_percent' => 40,
            'duration_days' => 365,
            'is_active' => true,
            'sort_order' => 2,
        ]);

        Sanctum::actingAs($admin);

        // No confirm_free_offer needed because the ₹2,000 cap leaves sale_price = ₹2,999 (> 0).
        $this->putJson("/api/superadmin/plans/{$plan->code}", [
            'list_price' => 4999,
            'discount_percent' => 100,
            'max_discount_amount' => 2000,
            'promo_title' => 'Flash Launch Offer',
        ])
            ->assertOk()
            ->assertJsonPath('plan.discount_percent', 100)
            ->assertJsonPath('plan.max_discount_amount', 2000)
            ->assertJsonPath('plan.discount_amount', 2000)
            ->assertJsonPath('plan.sale_price', 2999)
            ->assertJsonPath('plan.effective_discount_percent', 40)
            ->assertJsonPath('plan.is_discount_capped', true)
            ->assertJsonPath('plan.redeemable', false)
            ->assertJsonPath('plan.promo_title', 'Flash Launch Offer');

        $this->getJson('/api/public/plans')
            ->assertOk()
            ->assertJsonPath('plans.0.discount_percent', 100)
            ->assertJsonPath('plans.0.max_discount_amount', 2000)
            ->assertJsonPath('plans.0.sale_price', 2999)
            ->assertJsonPath('plans.0.effective_discount_percent', 40)
            ->assertJsonPath('plans.0.is_discount_capped', true);

        $quote = app(PurchaseQuoteService::class)->quote($student, 'expert');
        $this->assertSame(4999, $quote['subtotal']);
        $this->assertSame(2000, $quote['discount']);
        $this->assertSame(2999, $quote['total']);
        $this->assertSame(40, $quote['lines'][0]['discount_percent']);
    }
}
