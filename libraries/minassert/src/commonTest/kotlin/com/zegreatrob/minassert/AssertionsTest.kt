package com.zegreatrob.minassert

import com.zegreatrob.testmints.setup
import kotlin.test.Test
import kotlin.test.assertContains
import kotlin.test.assertIs
import kotlin.test.assertNotNull

class AssertionsTest {

    @Test
    fun anExtraRepeatedCharacterFailsEqualityWithTheDifference() = setup() exercise {
        runCatching { "aaa".assertIsEqualTo("aa") }
    } verify { result ->
        val failure = assertIs<AssertionError>(result.exceptionOrNull())
        assertContains(assertNotNull(failure.message).lines(), "A: a")
    }

    @Test
    fun assertContainsWithAMissingValueReportsTheListAndValue() = setup(object {
        val actual = listOf("A", "B", "C")
        val expected = "Z"
    }) exercise {
        runCatching { actual.assertContains(expected) }
    } verify { result ->
        result.exceptionOrNull()
            ?.message
            .assertIsEqualTo("[A, B, C] did not contain Z")
    }

    @Test
    fun assertContainsWithANullListExplainsWhyItFailed() = setup(object {
        val actual = null
        val expected = "Z"
    }) exercise {
        runCatching { actual.assertContains(expected) }
    } verify { result ->
        result.exceptionOrNull()
            ?.message
            .assertIsEqualTo("Target list was null")
    }

    @Test
    fun assertIsNotEqualToWithIdenticalValuesReportsTheValue() = setup(object {
        val thing = "a"
        val sameThing = "a"
    }) exercise {
        runCatching { thing.assertIsNotEqualTo(sameThing) }
    } verify { result ->
        result.exceptionOrNull()
            ?.message
            .assertIsEqualTo("Two values were unexpectedly identical: a")
    }
}
