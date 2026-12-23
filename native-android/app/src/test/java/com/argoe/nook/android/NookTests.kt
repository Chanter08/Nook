package com.argoe.nook.android

import org.junit.Test
import org.junit.Assert.*
import java.time.LocalDate
import java.time.YearMonth

class NookTests {
    @Test fun sharedInterfaceKeepsExactHttpsOrigin(){
        val origin="https://nook.example.test:8443/"
        assertTrue(isNookOrigin(origin,"https://nook.example.test:8443/pantry"))
        assertFalse(isNookOrigin(origin,"https://nook.example.test/pantry"))
        assertFalse(isNookOrigin(origin,"https://nook.example.test.evil.test:8443/"))
        assertFalse(isNookOrigin(origin,"http://nook.example.test:8443/"))
        assertFalse(isNookOrigin(origin,"https://user@nook.example.test:8443/"))
        assertFalse(isNookOrigin(origin,"file:///data/local/tmp/test"))
    }
    @Test fun notificationsOpenSharedWebRoutes(){
        assertEquals("/plans",sharedDestination("Weekly plan"))
        assertEquals("/plans",sharedDestination("Calendar"))
        assertEquals("/us",sharedDestination("Chores"))
        assertEquals("/pantry",sharedDestination("Pantry"))
        assertEquals("/",sharedDestination("https://example.test/"))
    }
    @Test fun onlyTheNookSessionIsSentWhenRegistering(){
        assertEquals("nook-session=ABC123",sessionCookie("theme=dark; nook-session=ABC123; other=1"))
        assertNull(sessionCookie("theme=dark; not-nook-session=ABC"))
        assertNull(sessionCookie("nook-session="))
        assertNull(sessionCookie(null))
    }
    @Test fun pushRoutesAreAllowlisted(){
        assertEquals("Weekly plan",pushDestination("/plans","meal:hash"))
        assertEquals("Calendar",pushDestination("/plans","event:hash"))
        assertEquals("Chores",pushDestination("/us","chore:hash"))
        assertEquals("Pantry",pushDestination("/pantry","pantry:hash"))
        assertEquals("Reminders",pushDestination("/us","test:hash"))
        assertEquals("Reminders",pushDestination("https://example.test","meal:hash"))
    }
    @Test fun originMustBePrivateHttpsOrigin(){
        assertEquals("nook.example.test",NookApi.validateOrigin("https://nook.example.test").host)
        listOf("http://nook.example.test","https://user:pass@nook.example.test","https://nook.example.test/path","https://nook.example.test/?a=b").forEach{
            assertTrue(runCatching{NookApi.validateOrigin(it)}.isFailure)
        }
    }
    @Test fun externalIdentityUsesZeroRecipeId(){
        val slot=obj("date" to "2026-12-14","mealType" to "Dinner","suggestion" to obj("recipeId" to -5,"servings" to 3,"webRecipe" to obj("externalId" to "everyday:chicken")))
        val result=planSelection(slot)
        assertEquals(0,result.getInt("recipeId"))
        assertEquals(3,result.getInt("servings"))
        assertEquals("everyday:chicken",result.getString("externalId"))
    }
    @Test fun fieldPayloadDistinguishesNullAndNumber(){
        val result=fieldsPayload(listOf(Field("quantity","Qty",type="number"),Field("expiryDate","Expiry",type="date"),Field("isActive","Active",type="bool")),mapOf("quantity" to "12.5","isActive" to "true"))
        assertEquals(12.5,result.getDouble("quantity"),.00001)
        assertTrue(result.isNull("expiryDate"))
        assertTrue(result.getBoolean("isActive"))
    }
    @Test fun tariffBandsAndFees(){
        assertEquals(2000*.1047+4000*.1298+65,UtilityMath.electricity(6000.0,365,2,65.0),.00001)
        assertEquals(66*1.3965+4*5.1395+59,UtilityMath.water(70.0,365,2,59.0),.00001)
        assertEquals(1000*.1047+32.5,UtilityMath.electricity(1000.0,182,2,65.0),1.0)
    }
    @Test fun partialMonthsAndReset(){
        val rows=listOf(MeterPoint(1,LocalDate.parse("2026-01-20"),100.0),MeterPoint(2,LocalDate.parse("2026-02-20"),131.0),MeterPoint(3,LocalDate.parse("2026-03-20"),100.0))
        val months=UtilityMath.monthly(rows,YearMonth.parse("2026-04"))
        val jan=months.first{it.month==YearMonth.parse("2026-01")}
        assertEquals(12.0,jan.usage!!,.00001)
        assertEquals(12L,jan.covered)
        assertNull(months.last().usage)
        assertNull(UtilityMath.daily(rows))
    }
    @Test fun invalidAmountsRejected(){
        listOf("NaN","-1","no").forEach{value->assertTrue(runCatching{fieldsPayload(listOf(Field("amount","Amount",type="number",required=true)),mapOf("amount" to value))}.isFailure)}
    }
}
