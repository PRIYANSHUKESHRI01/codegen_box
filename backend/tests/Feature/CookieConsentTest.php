<?php

namespace Tests\Feature;

use App\Models\CookieConsent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CookieConsentTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_policy_endpoint_exposes_version_and_categories(): void
    {
        $res = $this->getJson('/api/public/cookie-consent/policy')->assertOk();

        $res->assertJsonPath('policy_version', config('privacy.policy_version'))
            ->assertJsonCount(4, 'categories')
            ->assertJsonPath('categories.0.key', 'necessary')
            ->assertJsonPath('categories.0.required', true);
    }

    public function test_anonymous_visitor_can_record_consent_receipt_with_hashed_ip_and_link_on_login(): void
    {
        $visitorId = 'cid_testvisitor12345';

        $create = $this->postJson('/api/public/cookie-consent', [
            'visitor_id' => $visitorId,
            'action' => 'custom',
            'functional' => true,
            'analytics' => true,
            'marketing' => false,
            'gpc_detected' => true,
            'source' => 'preferences_modal',
            'page_path' => '/pricing',
        ])->assertCreated();

        $receiptId = $create->json('receipt.receipt_id');
        $this->assertNotEmpty($receiptId);
        $create->assertJsonPath('receipt.categories.necessary', true)
            ->assertJsonPath('receipt.categories.functional', true)
            ->assertJsonPath('receipt.categories.analytics', true)
            ->assertJsonPath('receipt.categories.marketing', false);

        $row = CookieConsent::where('receipt_id', $receiptId)->firstOrFail();
        $this->assertNull($row->user_id);
        $this->assertTrue($row->gpc_detected);
        $this->assertNotEmpty($row->ip_hash);
        $this->assertNotSame('127.0.0.1', $row->ip_hash);

        // Signing in and fetching /me/cookie-consent?visitor_id=... attaches the anonymous receipt to the user.
        $user = User::factory()->create(['role' => User::ROLE_USER]);
        Sanctum::actingAs($user);

        $mine = $this->getJson("/api/me/cookie-consent?visitor_id={$visitorId}")->assertOk();
        $mine->assertJsonPath('latest.receipt_id', $receiptId)
            ->assertJsonPath('latest.categories.analytics', true);

        $this->assertSame($user->id, $row->fresh()->user_id);
    }

    public function test_accept_all_and_reject_all_enforce_canonical_category_booleans(): void
    {
        $this->postJson('/api/public/cookie-consent', [
            'visitor_id' => 'cid_accept_all_test',
            'action' => 'accept_all',
            'functional' => false,
            'analytics' => false,
            'marketing' => false,
        ])->assertCreated()
            ->assertJsonPath('receipt.categories.functional', true)
            ->assertJsonPath('receipt.categories.analytics', true)
            ->assertJsonPath('receipt.categories.marketing', true);

        $this->postJson('/api/public/cookie-consent', [
            'visitor_id' => 'cid_reject_all_test',
            'action' => 'reject_all',
            'functional' => true,
            'analytics' => true,
            'marketing' => true,
        ])->assertCreated()
            ->assertJsonPath('receipt.categories.functional', false)
            ->assertJsonPath('receipt.categories.analytics', false)
            ->assertJsonPath('receipt.categories.marketing', false);
    }
}
