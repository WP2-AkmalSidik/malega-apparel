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
        Schema::table('products', function (Blueprint $table) {
            $table->string('care_instructions')->nullable()->after('fit');
            $table->text('back_image')->nullable()->after('featured_image');
            $table->text('side_image')->nullable()->after('back_image');
            $table->unsignedInteger('sort_order')->default(0)->after('status');
        });

        Schema::table('product_variants', function (Blueprint $table) {
            $table->text('back_image_url')->nullable()->after('image_url');
            $table->text('side_image_url')->nullable()->after('back_image_url');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn(['back_image_url', 'side_image_url']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['care_instructions', 'back_image', 'side_image', 'sort_order']);
        });
    }
};
